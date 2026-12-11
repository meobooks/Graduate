# Phase 2: Invitation and Version History

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#5-publish-draft-and-version-history) · [PHASE_0_1.md](PHASE_0_1.md)

## 1. Scope

- `invitation_assets` (asset metadata).
- `invitation_versions` (immutable snapshots).
- `invitation_version_assets` (version-to-asset links).
- Composite foreign key for `published_version_id`.
- Draft save with `draft_revision`.
- Publish, version history view, and restore (which creates a new version).
- Full status transition function: publish, keepsake, close and reopen. The rule that a Draft cannot be closed is already enforced in Phase 1 by `private.guard_invitation_status()`. Phase 2 extends that guard and does not introduce the rule.
- Two-phase deletion for assets, in the design only where no version references them.

Out of scope: Album, Guests, RSVP, Guestbook, Shared Memories.

## 2. Preconditions

- Phase 1 complete and tests passed.
- Owner has confirmed AD-02 (immutable snapshots) and AD-04 (`invitation_only` restore). Both are `CONFIRMED`.
- The meaning of `invitation_only` beyond the confirmed rule is `OPEN QUESTION` (ADR-OQ-14). Restore must be implemented to the confirmed rule only.
- The Phase 1 guard `private.guard_invitation_status()` exists, and P1-16, P1-27 and P1-28 pass. Phase 2 extends the guard and must not remove or weaken it.

## 3. Files and tables affected

- New tables: `invitation_assets`, `invitation_versions`, `invitation_version_assets`.
- Altered: `invitations` (adds the composite FK on `published_version_id`).
- Functions: Draft save, publish, restore, status transition (Edge Function plus SQL where transactional).
- Extends `private.guard_invitation_status()` from Phase 1 with `CREATE OR REPLACE`, keeping every Phase 1 check. The Phase 1 SQL is defined in [PHASE_0_1.md](PHASE_0_1.md#15-sql-design) and is not repeated here.

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 2 outline
CREATE TABLE public.invitation_assets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id   uuid NOT NULL REFERENCES public.invitations (id),
  kind            text NOT NULL,
  storage_bucket  text NOT NULL,
  storage_path    text NOT NULL,
  mime_type       text,
  byte_size       bigint,
  deletion_status text NOT NULL DEFAULT 'none',
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitation_assets_scope_unique UNIQUE (invitation_id, id)
);

CREATE TABLE public.invitation_versions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id             uuid NOT NULL REFERENCES public.invitations (id),
  version_number            integer NOT NULL,
  content                   jsonb NOT NULL,
  restored_from_version_id  uuid,
  created_by_owner_id       uuid NOT NULL REFERENCES public.owners (id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitation_versions_number_unique UNIQUE (invitation_id, version_number),
  CONSTRAINT invitation_versions_scope_unique UNIQUE (invitation_id, id),
  CONSTRAINT invitation_versions_restore_fk
    FOREIGN KEY (invitation_id, restored_from_version_id)
    REFERENCES public.invitation_versions (invitation_id, id)
);

CREATE TABLE public.invitation_version_assets (
  invitation_id uuid NOT NULL,
  version_id    uuid NOT NULL,
  asset_id      uuid NOT NULL,
  PRIMARY KEY (version_id, asset_id),
  CONSTRAINT ivv_version_fk FOREIGN KEY (invitation_id, version_id)
    REFERENCES public.invitation_versions (invitation_id, id),
  CONSTRAINT ivv_asset_fk FOREIGN KEY (invitation_id, asset_id)
    REFERENCES public.invitation_assets (invitation_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.invitations
  ADD CONSTRAINT fk_invitations_published_version
  FOREIGN KEY (id, published_version_id)
  REFERENCES public.invitation_versions (invitation_id, id);

-- Immutability for versions
CREATE OR REPLACE FUNCTION private.reject_mutation()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'row is immutable';
END;
$$;

CREATE TRIGGER invitation_versions_immutable BEFORE UPDATE OR DELETE ON public.invitation_versions
  FOR EACH ROW EXECUTE FUNCTION private.reject_mutation();
```

Notes on the outline:

- `published_version_id` points to a version of the same Invitation via `(id, published_version_id)`. Its composite target works because `invitation_versions.invitation_id` equals the Invitation's `id`.
- Restore inserts a new row with `restored_from_version_id`. It never updates an existing row.

## 5. Constraints and indexes

- `UNIQUE (invitation_id, version_number)`.
- `UNIQUE (invitation_id, id)` on versions and assets.
- Composite FKs described above.
- `ON DELETE RESTRICT` for version-referenced assets.
- Index on `invitation_versions (invitation_id, version_number DESC)` for history listing `DRAFT`.

## 6. RLS and security considerations

- RLS stays enabled on all three new tables. Policies are created only after review.
- Owner writes go through an Edge Function or RPC that checks owner ownership of the Invitation.
- Guests never read versions directly. The Guest content service returns only the published version's content.
- `status` and `published_version_id` are protected from direct client updates through column privileges or RPC only. `DRAFT`.
- Validate asset IDs found inside the JSONB content against `invitation_assets` in an Edge Function before publish. This is a brief requirement; the exact check is `DRAFT`.
- Storage paths are scoped by Invitation ID.

## 7. Lifecycle and transition rules

Confirmed rules to implement:

- Draft is visible only to the Owner. `CONFIRMED`
- A Draft cannot be closed. `CONFIRMED`. Enforced from Phase 1 by the guard (P1-16). Phase 2 keeps it.
- `closed_from_status` is set only when closing from `published` or `keepsake`. `CONFIRMED`
- Reopen returns to the stored `closed_from_status`. `CONFIRMED`
- Invitations are not auto-expired or auto-deleted. `CONFIRMED`

Transition function sketch `DRAFT`:

```text
draft      -> published            (publish)
published  -> keepsake, closed     (keepsake, close)
keepsake   -> published, closed    (publish-back, close)
closed     -> closed_from_status   (reopen)
```

Any other transition is rejected by the Phase 2 transition function.

Responsibility split:

- Phase 1 guard (`guard_invitation_status`): blocks Draft-to-Closed, and blocks closing with a `closed_from_status` that differs from the prior status.
- Phase 2 transition function: owns publish, keepsake, reopen, and rejects every transition not listed above. It relies on the Phase 1 guard and does not weaken it.

## 8. Test cases

| ID | Test | Expected |
|---|---|---|
| P2-01 | Save Draft with the current revision | Succeeds; `draft_revision` increments by 1 |
| P2-02 | Save Draft with a stale revision | Rejected; no change |
| P2-03 | Publish creates version 1 | `invitation_versions` gets one row; `published_version_id` points to it |
| P2-04 | Publish again creates version 2 | Version 1 unchanged |
| P2-05 | Update an existing version row | Rejected by the immutability trigger |
| P2-06 | Delete an existing version row | Rejected by the immutability trigger |
| P2-07 | Set `published_version_id` to a version of another Invitation | Rejected by composite FK |
| P2-08 | Restore version 1 | Creates version 3 with `restored_from_version_id` = version 1; version 1 unchanged |
| P2-09 | Restore changes no Album, RSVP, Guestbook, Shared Memories, session or Notification rows | Row counts and contents identical before and after |
| P2-10 | Delete an asset referenced by a version | Rejected by `ON DELETE RESTRICT` |
| P2-11 | Asset IDs in version JSON that do not exist in `invitation_assets` | Publish rejected by Edge Function |
| P2-12 | Self-reference: restore pointing to a version of another Invitation | Rejected by composite FK |
| P2-13 | Close a Draft, through the transition function | Rejected. Regression check that the Phase 1 guard still applies; P1-16 is the primary test |
| P2-14 | Close a published Invitation, then reopen | Returns to `published` |
| P2-15 | Close a keepsake Invitation, then reopen | Returns to `keepsake` |
| P2-16 | Closing does not delete any data | Row counts unchanged after close |
| P2-17 | Keepsake invitation can still be published back | Succeeds per transition table |
| P2-18 | Attempt an unlisted transition through the function, for example `draft` to `keepsake` | Rejected by the Phase 2 transition function |

## 9. Acceptance criteria

- All Phase 2 tests pass and their results are recorded. Until then, `NOT IMPLEMENTED`.
- Versions are immutable.
- Restore creates a new version and touches no other domain table.
- Asset referenced by any version cannot be removed.

## 10. Rollback and recovery

- Test environment only: drop the three tables and the functions, then remove the added constraint.
- Production: forward fix only. `PROPOSED`
- Deletion of Storage files for unreferenced assets uses the two-phase process in the database document.

## 11. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Circular create order between `invitations` and `invitation_versions` | Composite FK added last in this phase |
| Meaning of `invitation_only` unclear | Implement the confirmed rule only; raise ADR-OQ-14 |
| Asset IDs inside JSON drift from the asset table | Edge Function validation on publish |

Dependencies: Phase 1; Phase 3 is not required for this phase.
