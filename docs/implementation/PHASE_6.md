# Phase 6: Shared Memories

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#10-shared-memories) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md)

## 1. Scope

- `shared_memory_submissions` and `shared_memory_media`.
- Guest submission workflow: multi-file upload, sort, preview, remove before sending, consent, withdraw while Pending.
- Owner moderation: approve, reject with reason, re-approve a rejected submission, delete, sort approved content, enable or disable the feature.
- Guest visibility rules.
- Private Storage in the `shared-memories` bucket.
- File validation, retry and recovery.
- Keepsake and Closed behaviour.

## 2. Preconditions

- Phase 2 (Invitation, assets) and Phase 3 (Guests) complete.
- Upload limits decided (ADR-OQ-05). Blocking.
- Page layout rule decided (ADR-OQ-09). Blocking for the book view; the moderation workflow can proceed without it.
- Owner confirms the status set (see section 3).

## 3. Status semantics

| Status | Source | Meaning |
|---|---|---|
| `pending` | `CONFIRMED` | Submitted, awaiting Owner review |
| `approved` | `CONFIRMED` | Shown to permitted Guests |
| `rejected` | `CONFIRMED` | Rejected with a reason; visible to Owner and submitting Guest |
| `withdrawn` | `PROPOSED` | Guest withdrew a Pending submission |
| `deleted` | `PROPOSED` | Owner removed the submission; row retained for audit |

Transitions:

```mermaid
stateDiagram-v2
    [*] --> pending : Guest submits with consent
    pending --> approved : Owner approves
    pending --> rejected : Owner rejects with reason
    pending --> withdrawn : Guest withdraws (PROPOSED)
    rejected --> approved : Owner re-approves
    approved --> deleted : Owner deletes (PROPOSED)
    rejected --> deleted : Owner deletes (PROPOSED)
    withdrawn --> [*]
    deleted --> [*]
```

`withdrawn` and `deleted` are `PROPOSED` and must be confirmed before the migration. Until then, the schema uses only the three confirmed statuses, or the CHECK includes the two proposed values and is marked as such.

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 6 outline
CREATE TABLE public.shared_memory_submissions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id         uuid NOT NULL,
  guest_id              uuid NOT NULL,
  status                text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn', 'deleted')),
  consent_given_at      timestamptz NOT NULL,
  rejection_reason      text,
  reviewed_by_owner_id  uuid,
  reviewed_at           timestamptz,
  sort_order            integer,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shared_memory_scope_unique UNIQUE (invitation_id, id),
  CONSTRAINT shared_memory_guest_fk FOREIGN KEY (invitation_id, guest_id)
    REFERENCES public.guests (invitation_id, id),
  CONSTRAINT shared_memory_reviewer_fk FOREIGN KEY (invitation_id, reviewed_by_owner_id)
    REFERENCES public.invitations (id, owner_id),
  CONSTRAINT shared_memory_rejection_reason_check
    CHECK (status <> 'rejected' OR rejection_reason IS NOT NULL)
);

CREATE TABLE public.shared_memory_media (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id   uuid NOT NULL,
  submission_id   uuid NOT NULL,
  media_type      text NOT NULL CHECK (media_type IN ('image', 'video')),
  storage_path    text NOT NULL,
  mime_type       text,
  byte_size       bigint,
  sort_order      integer NOT NULL,
  deletion_status text NOT NULL DEFAULT 'none',
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shared_memory_media_submission_fk FOREIGN KEY (invitation_id, submission_id)
    REFERENCES public.shared_memory_submissions (invitation_id, id)
);
```

Notes:

- `reviewed_by_owner_id` uses the composite key to `invitations (id, owner_id)`, so the reviewer must own this Invitation. The key is nullable, so it applies only after review. With `MATCH SIMPLE` (default), a NULL reviewer skips the check, which is intended.
- The `rejection_reason` check requires a reason for rejected rows.
- Guest identity is not shown to other Guests or in the book. Guest-facing queries must select only the presentation columns and never `guest_id` or `reviewed_by_owner_id`. `CONFIRMED` requirement.

## 5. Consent

- Consent is recorded with a timestamp (`consent_given_at`) before the first file is uploaded. `CONFIRMED`
- Submission without consent is rejected.
- Consent wording is `OPEN QUESTION`.

## 6. Guest submission workflow

1. Guest opens the submission flow for their Invitation, which must have the feature enabled and be `published`. Keepsake and closed block new submissions `DRAFT`.
2. Guest selects multiple files, sorts them, previews and removes some.
3. Guest confirms consent.
4. Each file gets a signed upload URL and a `shared_memory_media` row with `deletion_status = 'none'`.
5. Submission is created as `pending` when all required files are uploaded, or as a draft submission until then `DRAFT`.
6. Guest may withdraw while `pending` (`PROPOSED` status).

## 7. Owner moderation

- Approve a pending submission. Status becomes `approved` and `reviewed_at` is set.
- Reject with a non-empty reason. Status becomes `rejected`.
- Re-approve a rejected submission. Confirmed.
- Delete a submission. `PROPOSED` as status; the Storage files are removed through the two-phase process.
- Sort approved content. Uses `sort_order` with the same reorder approach as Album media.
- Enable or disable submissions for the Invitation. Stored as a setting on the Invitation content `DRAFT`.

## 8. Visibility

| Viewer | Pending | Rejected | Approved |
|---|---|---|---|
| Owner of the Invitation | Yes | Yes | Yes |
| Submitting Guest | Yes (own) `DRAFT` | Yes (own) | Yes |
| Other Guests | No | No | Yes |
| Anonymous | No | No | No |

Shown to other Guests: no sender name, no date. `CONFIRMED`

## 9. Storage and file validation

- Bucket `shared-memories`, private. `PROPOSED`
- Path scoped by Invitation ID. `CONFIRMED`
- Originals never served to Guests. Display derivatives only, through signed URLs. `CONFIRMED`
- No direct download is offered. `CONFIRMED`
- File validation: MIME type and byte size against limits (`OPEN QUESTION`), plus content inspection `DRAFT`.
- Pending and rejected files are never placed in a public or Guest-readable path. `CONFIRMED`

## 10. Retry and recovery

- Failed uploads are retried with the same signed-URL flow. `DRAFT`
- Failed Storage deletions follow the two-phase process: `pending`, then `completed`, or `failed` for retry.
- A withdrawn or deleted submission keeps its database row for audit. Its files are removed. `PROPOSED`

## 11. Test cases

| ID | Test | Expected |
|---|---|---|
| P6-01 | Submit without consent | Rejected |
| P6-02 | Submit with consent and two files | Submission `pending`; two media rows |
| P6-03 | Owner approves | `approved`; visible to other Guests |
| P6-04 | Owner rejects without reason | Rejected by CHECK |
| P6-05 | Owner rejects with reason | `rejected`; not visible to other Guests |
| P6-06 | Re-approve a rejected submission | `approved` |
| P6-07 | Guest withdraws a pending submission (`PROPOSED`) | `withdrawn`; not visible to others |
| P6-08 | Guest attempts to withdraw an approved submission | Rejected |
| P6-09 | Guest query for Shared Memories | Returns only approved rows, without `guest_id` |
| P6-10 | Owner from another Invitation reviews a submission | Rejected by composite FK |
| P6-11 | Pending original requested by another Guest | Refused |
| P6-12 | Approved display derivative requested by a permitted Guest | Served via signed URL |
| P6-13 | Original file requested by any Guest | Refused |
| P6-14 | Submission during keepsake | Rejected |
| P6-15 | Approved content remains visible in keepsake | Visible to permitted Guests `DRAFT` |
| P6-16 | Owner deletes an approved submission (`PROPOSED`) | Files removed through two-phase process |
| P6-17 | Storage failure during delete | `failed`, then retried to `completed` |
| P6-18 | Owner sorts approved content | `sort_order` updated without constraint violation |
| P6-19 | Guest-facing response contains no sender name or date | Verified by response inspection |

## 12. Acceptance criteria

- Tests P6-01 to P6-13, P6-16 to P6-19 pass with results recorded.
- P6-14 and P6-15 match the keepsake rule as confirmed by the Owner.
- The status set is confirmed or the proposed values are removed.
- Upload limits and page rules are recorded before go-live.

## 13. Rollback and recovery

- Test environment: drop the two tables.
- Production: forward fix. Approved content is never deleted by a rollback.

## 14. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Accidental public exposure of Pending files | Private bucket; P6-11, P6-13 |
| Sender identity leaks in responses | Column selection rule; P6-09, P6-19 |
| Page layout undecided | ADR-OQ-09 blocks the book view only |
| Upload limits undecided | ADR-OQ-05 blocks uploads |

Dependencies: Phases 2 and 3; decisions ADR-OQ-05, ADR-OQ-09; status confirmation for `withdrawn` and `deleted`.
