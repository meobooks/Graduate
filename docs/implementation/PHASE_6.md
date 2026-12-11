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
- Staging approach for the upload sequence (section 6): a `draft` submission status or a separate upload-session table. `OPEN QUESTION`, not chosen.
- Retention rules for staging rows, partial uploads and failed deletions. `OPEN QUESTION`.
- Placement and default of `memories_submission_open` (section 7.1). `DRAFT`. Not placed in Phase 1.

## 3. Status semantics

| Status | Source | Meaning |
|---|---|---|
| `pending` | `CONFIRMED` | Submitted, awaiting Owner review |
| `approved` | `CONFIRMED` | Shown to permitted Guests |
| `rejected` | `CONFIRMED` | Rejected with a reason; visible to Owner and submitting Guest |
| `withdrawn` | Action `CONFIRMED`; status name `PROPOSED` | Guest withdraws a Pending submission (PRODUCT_SPEC 10). The status name is not confirmed |
| `deleted` | Action `CONFIRMED`; status name `PROPOSED` | Owner deletes a submission (PRODUCT_SPEC 10). The status name is not confirmed; the row is retained for audit |
| `draft` | `PROPOSED` | Staging parent during upload. Present only if the staging option in section 6 is chosen. Never in the moderation queue or visible to any Guest |

Transitions:

```mermaid
stateDiagram-v2
    [*] --> draft : Consent recorded, staging parent created (PROPOSED option)
    draft --> pending : All files validated
    [*] --> pending : Guest submits with consent (no staging status)
    pending --> approved : Owner approves
    pending --> rejected : Owner rejects with reason
    pending --> withdrawn : Guest withdraws (PROPOSED)
    rejected --> approved : Owner re-approves
    approved --> deleted : Owner deletes (PROPOSED)
    rejected --> deleted : Owner deletes (PROPOSED)
    withdrawn --> [*]
    deleted --> [*]
```

The status names `withdrawn` and `deleted`, and the `draft` value, are `PROPOSED` and must be confirmed before the migration. The actions behind them (Guest withdraw, Owner delete) are `CONFIRMED` by PRODUCT_SPEC section 10. Until the names are confirmed, the schema uses only the three confirmed statuses, or the CHECK includes the proposed values and is marked as such.

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 6 outline
CREATE TABLE public.shared_memory_submissions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id         uuid NOT NULL,
  guest_id              uuid NOT NULL,
  status                text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn', 'deleted')),  -- withdrawn and deleted are PROPOSED; 'draft' is PROPOSED only if the staging option is chosen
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
    CHECK (status <> 'rejected' OR (rejection_reason IS NOT NULL AND char_length(btrim(rejection_reason)) > 0))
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

-- DRAFT: feature switch, placed in Phase 6 (not Phase 1), in line with rsvp_settings in Phase 5
CREATE TABLE public.shared_memory_settings (
  invitation_id              uuid PRIMARY KEY REFERENCES public.invitations (id),
  memories_submission_open   boolean NOT NULL,  -- default and row creation: OPEN QUESTION, not chosen
  updated_at                 timestamptz NOT NULL DEFAULT now()
);
```

Notes:

- `reviewed_by_owner_id` uses the composite key to `invitations (id, owner_id)`, so the reviewer must own this Invitation. The key is nullable, so it applies only after review. With `MATCH SIMPLE` (default), a NULL reviewer skips the check, which is intended.
- The `rejection_reason` check requires a reason for rejected rows. The earlier version accepted an empty string. The check now also rejects empty and whitespace-only reasons, matching the non-empty rule in section 7. `DRAFT`.
- A `shared_memory_media` row cannot exist before its submission row. The composite FK enforces this (P6-24). The upload sequence in section 6 creates the parent first.
- Guest identity is not shown to other Guests or in the book. Guest-facing queries must select only the presentation columns and never `guest_id` or `reviewed_by_owner_id`. `CONFIRMED` requirement.

## 5. Consent

- Consent is recorded with a timestamp (`consent_given_at`) before the first file is uploaded. `CONFIRMED`
- Because `consent_given_at` is NOT NULL on the submission, consent is recorded on the parent row before any media row exists (section 6, step 3).
- Submission without consent is rejected.
- Consent wording is `OPEN QUESTION`.

## 6. Guest submission workflow

The sequence below is required because `shared_memory_media` references `shared_memory_submissions`. A media row cannot be created before its parent exists. Steps 1 to 3 happen on the client and the Edge Function. The server checks in steps 1 and 2 run before any staging row is written.

1. **Authenticate the Guest.** Resolve the verified session to one Guest and one Invitation. The Guest must belong to that Invitation (Phase 3 request guard). `CONFIRMED` (SECURITY_MODEL section 4).
2. **Verify the state.** The Invitation must be `published` and `memories_submission_open` must be true (section 7.1). Keepsake refuses submissions `CONFIRMED` (section 8.1). Closed refuses submissions `DRAFT`.
3. **Select and confirm.** The Guest selects multiple files, sorts them, previews and removes some. The Guest confirms consent. Consent is recorded with `consent_given_at` (section 5). Nothing is sent to the server before this step is complete.
4. **Create the staging parent.** Create the submission row in a staging state, or a record in a separate upload-session table. The choice between a `draft` status and a separate table is `OPEN QUESTION` and is not chosen here.
5. **Create the media rows and upload.** Create one `shared_memory_media` row per file, with `deletion_status = 'none'`, referencing the staging parent. Issue a short-lived signed upload URL for each file's path in the private `shared-memories` bucket. The URL is issued only after steps 1 and 2 pass. The URL lifetime is `OPEN QUESTION` (ADR-OQ-13). `PROPOSED`.
6. **Validate all files.** Check MIME type, byte size and count against limits (`OPEN QUESTION`, ADR-OQ-05), and inspect content (`DRAFT`). A file that fails validation is not counted as a valid media row.
7. **Transition to `pending`.** Only when all required files are validated, the submission becomes `pending` and enters the Owner's moderation queue. Staging rows are never shown in the queue or to any Guest (P6-25). `DRAFT`.
8. **Withdraw.** The Guest may withdraw while `pending`. The action is `CONFIRMED`; the status name `withdrawn` is `PROPOSED`.

Failure, retry and cleanup: a failed upload, a partial set of media rows, and an abandoned staging parent are not resolved by this document. Retention rules and the cleanup process are `OPEN QUESTION`. Until they are confirmed, no automatic cleanup is specified, and no test asserts cleanup behaviour.

## 7. Owner moderation

- Approve a pending submission. Status becomes `approved` and `reviewed_at` is set.
- Reject with a non-empty reason. Status becomes `rejected`.
- Re-approve a rejected submission. Confirmed.
- Delete a submission. The action is `CONFIRMED` (PRODUCT_SPEC 10). The status name `deleted` is `PROPOSED`. The Storage files are removed through the two-phase process.
- Sort approved content. Uses `sort_order` with the same reorder approach as Album media.
- Enable or disable submissions for the Invitation. The capability is `CONFIRMED` (PRODUCT_SPEC 10). Storage is in `shared_memory_settings` (section 7.1). `DRAFT`.

### 7.1 Feature switch `DRAFT`

- `shared_memory_settings` holds `memories_submission_open` for each Invitation. It is placed in Phase 6, following the `rsvp_settings` pattern in Phase 5. It is not placed in Phase 1.
- The switch is separate from the lifecycle check. Submissions need both `published` and `memories_submission_open = true` (section 6, step 2).
- Default value and row creation time: `OPEN QUESTION`. Not chosen here.
- The alternative of a centralized feature-settings design is not chosen here. Choosing it would change this table's placement.

## 8. Visibility

| Viewer | Pending | Rejected | Approved |
|---|---|---|---|
| Owner of the Invitation | Yes | Yes | Yes |
| Submitting Guest | Yes (own) `DRAFT` | Yes (own) | Yes |
| Other Guests | No | No | Yes |
| Anonymous | No | No | No |

Shown to other Guests: no sender name, no date. `CONFIRMED`

Approved content is visible to permitted Guests in the `published` state only. The keepsake and closed rules in section 8.1 override the table for Guests.

### 8.1 Keepsake and Closed `CONFIRMED` for keepsake, `DRAFT` for closed

- **Keepsake.** A Keepsake Guest can log in and view only the public Graduate Album. RSVP, Guestbook, Countdown and uploads are disabled (PRODUCT_SPEC 4). Shared Memories are therefore not returned to any Guest, including previously Approved submissions. No signed URL for Shared Memories is issued to a Guest. `CONFIRMED`
- **Owner access is unchanged.** The Owner keeps full access in keepsake (PRODUCT_SPEC 4), so the Owner can still moderate, reorder and delete under the Owner rules. `CONFIRMED`
- **Enforcement is server-side.** The Edge Function returns no Shared Memories content to a Guest in keepsake and issues no signed URL for them. Hiding the UI alone is not sufficient. `DRAFT` mechanism.
- **Closed.** PRODUCT_SPEC 4 gives a Guest a closed-invitation notice, and no data is deleted. Guest reads and submissions for Shared Memories are refused while closed. `DRAFT`. This is not stated directly in PRODUCT_SPEC and must be confirmed by the Owner before it is relied on.

## 9. Storage and file validation

- Bucket `shared-memories`, private. `PROPOSED`
- Path scoped by Invitation ID. `CONFIRMED`
- Originals never served to Guests. Display derivatives only, through signed URLs. `CONFIRMED`
- Signed URL lifetime for Shared Memories: `OPEN QUESTION` (ADR-OQ-13). No value is set here.
- No signed URL is issued for Shared Memories in keepsake (section 8.1). `CONFIRMED` for keepsake, mechanism `DRAFT`.
- No direct download is offered. `CONFIRMED`
- File validation: MIME type and byte size against limits (`OPEN QUESTION`), plus content inspection `DRAFT`.
- Pending and rejected files are never placed in a public or Guest-readable path. `CONFIRMED`
- Storage paths for original and display-derivative media: `OPEN QUESTION`. The draft `shared_memory_media` table (section 4) has one `storage_path` column and no separate original or display-derivative path. Phase 4 Album uses `original_storage_path` and `display_storage_path` for `graduate_media`. Whether Shared Memories uses the same two-path layout, and the exact path format, is not decided. The Invitation ID scope above is `CONFIRMED`. Until the Owner decides, the layout must not be implemented.

## 10. Retry and recovery

- Failed uploads are retried with the same signed-URL flow. `DRAFT`
- Failed Storage deletions follow the two-phase process: `pending`, then `completed`, or `failed` for retry.
- A withdrawn or deleted submission keeps its database row for audit. Its files are removed. `PROPOSED`

## 11. Test cases

| ID | Test | Expected |
|---|---|---|
| P6-01 | Submit without consent | Rejected |
| P6-02 | Submit with consent and two files, both validated | Submission `pending` only after both files are validated; two media rows. **Blocked:** Edge Function upload sequence |
| P6-03 | Owner approves | `approved`; visible to other Guests |
| P6-04 | Owner rejects without reason | Rejected by CHECK |
| P6-05 | Owner rejects with reason | `rejected`; not visible to other Guests |
| P6-06 | Re-approve a rejected submission | `approved` |
| P6-07 | Guest withdraws a pending submission (action `CONFIRMED`; status name `PROPOSED`) | `withdrawn`; not visible to others. **Blocked:** Edge Function |
| P6-08 | Guest attempts to withdraw an approved submission | Rejected |
| P6-09 | Guest query for Shared Memories | Returns approved rows, and the requesting Guest's own pending or rejected rows only (section 8). No `guest_id` in output. No other Guest's rows. **Blocked:** Edge Function |
| P6-10 | Owner from another Invitation reviews a submission | Rejected by composite FK |
| P6-11 | Pending original requested by another Guest | Refused |
| P6-12 | Approved display derivative requested by a permitted Guest | Served via signed URL |
| P6-13 | Original file requested by any Guest | Refused |
| P6-14 | Submission during keepsake | Rejected server-side. Rule `CONFIRMED` (PRODUCT_SPEC 4). **Blocked:** Edge Function |
| P6-15 | Previously approved content in keepsake | Not returned to any Guest, and no signed URL issued. Owner still sees it. Rule `CONFIRMED` (PRODUCT_SPEC 4). **Blocked:** Edge Function. Not reported as passing |
| P6-16 | Owner deletes an approved submission (action `CONFIRMED`; status name `PROPOSED`) | Files removed through two-phase process. **Blocked:** Edge Function |
| P6-17 | Storage failure during delete | `failed`, then retried to `completed` |
| P6-18 | Owner sorts approved content | `sort_order` updated without constraint violation |
| P6-19 | Guest-facing response contains no sender name or date | Verified by response inspection. **Blocked:** Edge Function |
| P6-20 | Guest requests a signed URL for approved Shared Memories in keepsake | Refused. No URL issued. Server-side check. **Blocked:** Edge Function |
| P6-21 | Guest submits while `memories_submission_open` is false | Refused. Default is `OPEN QUESTION`; the test runs once the setting is recorded. **Blocked:** Edge Function |
| P6-22 | Guest requests a rejected display derivative belonging to another Guest | Refused. **Blocked:** Edge Function and Storage policy |
| P6-23 | Submission moved to `pending` before all files are validated | Refused. **Blocked:** Edge Function. Staging option is `OPEN QUESTION` |
| P6-24 | Media row inserted with no parent submission | Rejected by composite FK `shared_memory_media_submission_fk`. Schema-level |
| P6-25 | Staging submission (if the staging option is chosen) requested by the moderation queue or a Guest | Not returned. **Blocked:** Edge Function. Applies only if a staging status or table is chosen |
| P6-26 | Submission rejected with an empty or whitespace-only reason | Rejected by CHECK. Schema-level |

## 11.1 Guest UI prototype (mock data only)

The Guest Shared Memories page at `/i/:invitationRef/memories` is a front-end prototype. It uses an in-memory mock (`src/features/memories/mockApi.ts`) and no Supabase, Storage, Edge Function or authentication. It proves none of the tests in section 11.

Implemented only from `CONFIRMED` rules (PRODUCT_SPEC section 10 and section 4):

- Approved content is shown to Guests in `published`. Sender and send date are absent from the Guest view models; the Zod schemas reject `guest_id` and dates.
- Keepsake: the page requests and shows nothing, and offers no upload. Draft: no access.
- Guest sends several files, sorts, previews and removes them before sending, and must tick consent. Guest can withdraw a Pending submission.
- The Guest sees their own Pending, Approved and Rejected submissions with those status names.
- The Owner's on/off switch hides the form when off.
- No download control. Images only. No video upload.

Deliberately not decided (each remains `OPEN QUESTION`; the prototype takes no position):

| Topic | Prototype behaviour |
|---|---|
| Page layout and flip-book paging (ADR-OQ-09) | Each Approved submission is one scrapbook card, in list order. No paging or flipping |
| Upload limits: count, size, MIME, duration (ADR-OQ-05) | None enforced. The file picker only offers `image/*` because video is out of scope |
| Closed: whether Shared Memories are hidden (section 8.1, `DRAFT`) | Shows the closed notice and no memory content, matching the confirmed closed-invitation notice |
| Approved but display derivative not yet available (processing lifecycle, open in ADR-013) | Not modelled. Every mock Approved item is displayable, and no rule for hiding or placeholder-showing unready items is chosen |
| Storage paths (ADR-013 confirms separate original and display paths; the path format is open) | No storage and no path handling; mock images are inline placeholders, not photographs |
| Consent wording (section 5) | Placeholder sentence |
| Whether a Guest sees the rejection reason | Not shown |
| Status names `withdrawn`, `deleted`, `draft` | A withdrawn submission simply leaves the Guest's list |
| Default of `memories_submission_open` | Mock default is on; `?mock=submissions-off` shows the off state |

Mock controls for demos and tests: `?mock=load-error-once`, `submit-error-once`, `empty`, `submissions-off`.

## 12. Acceptance criteria

- Schema-level tests (P6-04, P6-10, P6-24, P6-26) pass with results recorded, once run against a test database. This document does not run them.
- Other tests (P6-01 to P6-03, P6-05 to P6-09, P6-11 to P6-23, P6-25) are blocked until the Edge Function, the storage policy or a decision exists. They are `NOT IMPLEMENTED` and are not claimed as passing.
- P6-14 and P6-15 follow the keepsake rule in PRODUCT_SPEC 4. The rule is `CONFIRMED`, so the tests expect denial. Passing needs the server-side check in section 8.1.
- The status set is confirmed, or the proposed values are removed.
- The staging option (section 6), retention rules, `memories_submission_open` default, upload limits and page rules are recorded before go-live.

## 13. Rollback and recovery

- Test environment: drop the three Phase 6 tables in dependency order. `shared_memory_media` first, since it references `shared_memory_submissions`. `shared_memory_submissions` next. `shared_memory_settings` in any order, since it references only `invitations`. Drop a staging table too, if one was added.
- Production: forward fix. Approved content is never deleted by a rollback, and Storage objects are removed only through the two-phase process.

## 14. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Accidental public exposure of Pending files | Private bucket; P6-11, P6-13, P6-22 |
| Sender identity leaks in responses | Column selection rule; P6-09, P6-19 |
| Shared Memories served in keepsake through API or signed URL | Server-side keepsake check; P6-15, P6-20 |
| Media row created before its submission | Composite FK; P6-24 |
| Staging rows or partial uploads accumulate | Retention rules `OPEN QUESTION`; no cleanup specified yet |
| Page layout undecided | ADR-OQ-09 blocks the book view only |
| Upload limits undecided | ADR-OQ-05 blocks uploads |

Dependencies: Phases 2 and 3; decisions ADR-OQ-05, ADR-OQ-09, ADR-OQ-13 (signed URL lifetime); the staging option; retention rules; the `memories_submission_open` default; status confirmation for `withdrawn`, `deleted` and `draft`.
