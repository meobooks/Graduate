# Phase 4: Graduate Album

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#9-graduate-album) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [PHASE_2.md](PHASE_2.md) · [PHASE_3.md](PHASE_3.md)

## 1. Scope

- `graduate_albums`, `graduate_media`, `guest_album_progress`.
- Upload, progress tracking, retry and cancel, reorder.
- Video thumbnail selection.
- Non-destructive crop, rotate and trim. Originals are never altered.
- Restore original.
- Album title, introduction and cover management.
- Guest playback progress per Guest and Invitation.
- Deletion with nearest-valid-media fallback (ADR-006).
- Coverflow behaviour is a frontend concern; the server supplies ordered, permitted media and progress.

Out of scope: Shared Memories, RSVP, Guestbook.

## 2. Preconditions

- Phase 2 complete (Invitation content and assets).
- Phase 3 complete (Guest sessions and request guard).
- Upload limits decided (ADR-OQ-05). **Blocking.** ADR-007 defers this, so the limits must be recorded before the upload endpoint is built.
- Image and video processing approach decided (ADR-OQ-12 covers frontend; processing pipeline is an open item in the system architecture).

## 3. Files and tables affected

- New: `graduate_albums`, `graduate_media`, `guest_album_progress`.
- Edge Functions: upload request, upload confirm, media reorder, media delete, progress update, cover set (names `PROPOSED`).
- Storage: `graduate-media` bucket, original and display derivative paths.

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 4 outline
CREATE TABLE public.graduate_albums (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id    uuid NOT NULL UNIQUE REFERENCES public.invitations (id),
  title            text,
  introduction     text,
  cover_media_id   uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT graduate_albums_scope_unique UNIQUE (invitation_id, id)
);

CREATE TABLE public.graduate_media (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id            uuid NOT NULL,
  album_id                 uuid NOT NULL,
  media_type               text NOT NULL CHECK (media_type IN ('image', 'video')),
  processing_status        text NOT NULL,
  sort_order               integer NOT NULL,
  duration_ms              integer,
  edit_spec                jsonb NOT NULL DEFAULT '{}'::jsonb,
  original_storage_path    text NOT NULL,
  display_storage_path     text,
  deletion_status          text NOT NULL DEFAULT 'none',
  deleted_at               timestamptz,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT graduate_media_scope_unique UNIQUE (invitation_id, id),
  CONSTRAINT graduate_media_album_fk FOREIGN KEY (invitation_id, album_id)
    REFERENCES public.graduate_albums (invitation_id, id),
  CONSTRAINT graduate_media_order_unique UNIQUE (album_id, sort_order)
    DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT graduate_media_video_duration
    CHECK (media_type <> 'video' OR processing_status <> 'ready' OR duration_ms IS NOT NULL)
);

ALTER TABLE public.graduate_albums
  ADD CONSTRAINT fk_albums_cover_media
  FOREIGN KEY (invitation_id, cover_media_id)
  REFERENCES public.graduate_media (invitation_id, id)
  DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE public.guest_album_progress (
  invitation_id      uuid NOT NULL,
  guest_id           uuid NOT NULL,
  current_media_id   uuid,
  video_position_ms  integer NOT NULL DEFAULT 0,
  auto_advance       boolean NOT NULL DEFAULT false,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, guest_id),
  CONSTRAINT progress_guest_fk FOREIGN KEY (invitation_id, guest_id)
    REFERENCES public.guests (invitation_id, id),
  CONSTRAINT progress_media_fk FOREIGN KEY (invitation_id, current_media_id)
    REFERENCES public.graduate_media (invitation_id, id),
  CONSTRAINT progress_position_check CHECK (current_media_id IS NOT NULL OR video_position_ms = 0)
);
```

Notes:

- `graduate_media_album_fk` references `graduate_albums (invitation_id, id)`, which matches the UNIQUE constraint declared on the album.
- The cover FK is added after both tables exist, because of the circular reference.
- Reordering uses the deferred unique constraint inside one transaction. Without deferral, swapping two positions would violate the constraint mid-update.
- `duration_ms` is required for ready videos. Whether it must always be present, including for uploads that are not yet ready, is a design point `OPEN QUESTION` tied to upload limits.
- The duration CHECK uses an explicit `duration_ms IS NOT NULL` test. A CHECK that evaluates to NULL passes, so a bare comparison such as `duration_ms > 0` would accept a NULL. The explicit test rejects a ready video with no duration (P4-03). `DRAFT`
- `graduate_media` rows are never hard-deleted. The cover FK and the progress FK use the default `NO ACTION`, so a physical DELETE of a referenced row fails. Deletion is status-based (section 8). `DRAFT`
- This outline has no CHECK on `processing_status`, and no CHECK that forbids a negative `video_position_ms`. Both are schema points for review. They are not added here. `OPEN QUESTION`

## 5. Constraints and indexes

- `UNIQUE (invitation_id)` on albums: one Album per Invitation.
- Deferred unique `(album_id, sort_order)`.
- Reorder strategy `DRAFT`: the Edge Function renumbers `sort_order` values in one transaction. The deferred unique constraint is checked at commit, so duplicates that appear during the transaction are allowed. A transaction that commits duplicates fails as a whole. Deleted rows keep their `sort_order` values. Whether a reorder renumbers deleted rows is `OPEN QUESTION`; this outline does not choose it.
- Cover validation: image, ready, not deleted, same Invitation. `DRAFT` mechanism:
  1. The set-cover transaction locks the target row (`SELECT ... FOR UPDATE` on `graduate_media`).
  2. It checks `media_type = 'image'`, `processing_status = 'ready'` and `deletion_status = 'none'`.
  3. It updates `graduate_albums.cover_media_id`. The composite FK `fk_albums_cover_media` proves the media is in the same Invitation.
  The three media checks are not enforced by a constraint in this outline. A database trigger is an option for defence in depth. It is not chosen here.
- Cover deletion: what `cover_media_id` becomes when the cover media is deleted is `OPEN QUESTION`. PRODUCT_SPEC section 9 and ADR-006 do not cover it, and this outline does not set it (P4-22).
- Index on `graduate_media (album_id, sort_order) WHERE deletion_status = 'none'` `DRAFT`.

## 6. Upload and processing flow

1. Owner requests an upload. The Edge Function checks ownership and creates a media row with `processing_status` pending and `deletion_status` none.
2. A short-lived signed upload URL is returned for the original.
3. The client uploads and confirms.
4. Processing creates a display derivative and sets `ready`. For video, it records `duration_ms` and the thumbnail position.
5. Progress is exposed to the Owner for each file. Retry and cancel apply to pending or failed rows.

Upload size, count, duration and MIME allowlist: `OPEN QUESTION`. They must be decided before step 1 accepts input.

## 7. Non-destructive editing

- Crop, rotate and trim are stored in `edit_spec`.
- The original file is never overwritten.
- Restore original clears `edit_spec` and keeps the original file.
- Display derivatives are regenerated from the original when `edit_spec` changes. `DRAFT`
- Video thumbnail position is stored in `edit_spec`, as in the database document (section 3.9). `DRAFT`

### 7.1 Presentation and playback (frontend, `CONFIRMED`)

These rules come from PRODUCT_SPEC section 9.1. The frontend applies them. The server only stores and returns the ordered media and the progress.

- Coverflow shows exactly three media: the centre item is prominent, and the two sides are smaller, faded and may be partly covered.
- Swipe and drag move between items. Tapping the centre item opens fullscreen. A media counter is shown.
- Images and videos share one Album.
- A video plays only when it is in the centre position. Videos are muted by default and do not loop.
- Auto-advance is optional. An image advances after 7 seconds. A video advances when it ends. The Album loops.
- Progress is saved per Guest and Invitation: current media, video timestamp and auto-advance preference.

## 8. Album progress and deletion

- Progress is stored per Guest and Invitation: current media, video position, auto-advance.
- When the current media is deleted, the server applies ADR-006 `CONFIRMED`:
  - nearest valid media by `sort_order`, on a tie the later one;
  - valid means in the same Album and Invitation, `ready`, not deleted;
  - if none exists, `current_media_id` NULL and `video_position_ms` 0.
- Reading of "not deleted" `DRAFT` (to confirm): `deletion_status = 'none'`. A row in `pending`, `failed` or `completed` is not valid, so the fallback never selects media that is being deleted.
- Distance `DRAFT`: the absolute difference between `sort_order` values. Gaps in `sort_order` are handled by this measure only.
- Timing `DRAFT`: the fallback runs in the same transaction as the step 1 state change (`pending`), as ADR-006 requires. Guests stop being served the deleted media at that point.
- `video_position_ms` when the fallback selects a different, non-null media is not specified. `OPEN QUESTION`. This outline sets 0 only in the NULL case.
- Deletion follows the two-phase process in the database document. Database state is set to `pending` first; the Storage file is deleted; then `completed`. A failed step leaves `failed` for retry.

## 9. RLS and security considerations

- RLS enabled on all three tables.
- Originals stay in the private bucket. Guests receive display derivatives only, through short-lived signed URLs.
- Guest progress updates are accepted only for the Guest's own Invitation, checked by the request guard.
- Pending media are not returned to Guests.
- Owner actions (upload, reorder, cover, delete, edit) are checked against the Owner's own Invitations. Owner A cannot act on Owner B's Album or media (P4-20). The requirement is `CONFIRMED` (SECURITY_MODEL section 3). The mechanism is `DRAFT`.
- A progress write must reference media that is `ready` and not deleted. A Guest request for a pending, failed or deleted media is refused (P4-19). `DRAFT`
- Edit specs and storage paths must not reveal other Invitations' IDs in a way that allows enumeration. Paths are scoped by Invitation ID, which is a `CONFIRMED` rule; whether Invitation IDs are sensitive is `OPEN QUESTION`.

## 10. Test cases

| ID | Test | Expected |
|---|---|---|
| P4-01 | Create two Albums for one Invitation | Second row rejected by `UNIQUE (invitation_id)`. Schema-level; runnable once the DDL is applied to a test database |
| P4-02 | Add an image and a video to the same Album | Both accepted. Schema-level |
| P4-03 | Video marked `ready` without `duration_ms` | Rejected by CHECK. Schema-level |
| P4-04 | Swap `sort_order` of two media in one transaction | Succeeds with deferred unique. A commit that leaves duplicates fails. Schema-level |
| P4-05 | Set cover to a video | **Blocked:** Edge Function cover transaction. Rejected by the check in section 5 |
| P4-06 | Set cover to a pending, failed or deleted image | **Blocked:** Edge Function cover transaction. Rejected by the check in section 5 |
| P4-07 | Set cover to media from another Invitation | Rejected by composite FK `fk_albums_cover_media`. Schema-level |
| P4-08 | Current media deleted; a later valid neighbour is nearest | **Blocked:** fallback logic. Moves to that media |
| P4-09 | Equal distance, both sides valid | **Blocked:** fallback logic. Chooses the later one |
| P4-10 | Current media deleted; no valid media | **Blocked:** fallback logic. `current_media_id` NULL, `video_position_ms` 0 |
| P4-11 | Progress set to another Invitation's media | Rejected by composite FK. Schema-level |
| P4-12 | Guest requests a pending media | **Blocked:** Edge Function. Not returned |
| P4-13 | Original file requested by a Guest | **Blocked:** Edge Function and Storage policy. Refused |
| P4-14 | Restore original after crop | **Blocked:** Edge Function. Original file unchanged; `edit_spec` cleared |
| P4-15 | Owner trims video | **Blocked:** Edge Function. `edit_spec` updated; original unchanged |
| P4-16 | Video reaches end with auto-advance on | **Blocked:** frontend test. Advances per PRODUCT_SPEC 9.1; progress recorded |
| P4-17 | Upload with limits not yet set | **Blocked** until ADR-OQ-05 is decided |
| P4-18 | Two-phase delete retry after a Storage failure | **Blocked:** Edge Function. Ends `completed` after retry |
| P4-19 | Progress set to a pending, failed or deleted media | **Blocked:** Edge Function. Refused |
| P4-20 | Owner A uploads, reorders or deletes in Owner B's Album | **Blocked:** Edge Function ownership check. Refused |
| P4-21 | Guest A updates progress for Guest B in the same Invitation | **Blocked:** Edge Function. Refused; the progress row is written only for the session's own Guest |
| P4-22 | Cover media is deleted | **Blocked** until the cover-deletion behaviour is decided (`OPEN QUESTION`) |
| P4-23 | Storage step fails after the `pending` state change | **Blocked:** transaction test. The fallback and the `pending` state commit or roll back together (ADR-006) |

## 11. Acceptance criteria

- Schema-level tests (P4-01 to P4-04, P4-07, P4-11) pass with results recorded, once run against a test database. This document does not run them.
- Tests marked blocked need an Edge Function, the fallback logic, the frontend or a decision. They are `NOT IMPLEMENTED` and are not claimed as passing.
- P4-17 is satisfied only after the upload limits decision is recorded (ADR-OQ-05).
- P4-22 is satisfied only after the cover-deletion behaviour is decided.
- No original file is reachable by a Guest.
- Fallback rule matches ADR-006 in every case.

## 12. Rollback and recovery

- Test environment: drop the three tables and the cover constraint first.
- Production: forward fix. Storage originals are never deleted by a rollback.
- Restored originals rely on retained files; the two-phase deletion protects them.

## 13. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Upload limits undecided | Blocking; P4-17 |
| Large video processing cost | Decide pipeline first (system architecture open items) |
| Storage and database drift after failed deletion | Two-phase deletion with retry |
| Deferred constraint misuse | Reorder logic reviewed; covered by P4-04 |
| Cover media deleted, cover left dangling | Decide behaviour (`OPEN QUESTION`); P4-22 |
| Reorder renumbers or skips deleted rows inconsistently | Decide strategy (`OPEN QUESTION`); keep one transaction |
| Fallback selects media in Storage deletion | "Not deleted" read as `deletion_status = 'none'` (`DRAFT`); P4-08, P4-23 |

Dependencies: Phases 2 and 3; Owner decisions on upload limits and processing approach.
