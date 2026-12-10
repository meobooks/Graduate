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

## 5. Constraints and indexes

- `UNIQUE (invitation_id)` on albums: one Album per Invitation.
- Deferred unique `(album_id, sort_order)`.
- Cover validation: image, ready, not deleted, same Invitation. Enforced in the set-cover transaction.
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

## 8. Album progress and deletion

- Progress is stored per Guest and Invitation: current media, video position, auto-advance.
- When the current media is deleted, the server applies ADR-006:
  - nearest valid media by `sort_order`, on a tie the later one;
  - valid means in the same Album and Invitation, `ready`, not deleted;
  - if none exists, `current_media_id` NULL and `video_position_ms` 0.
- Deletion follows the two-phase process in the database document. Database state is set to `pending` first; the Storage file is deleted; then `completed`. A failed step leaves `failed` for retry.

## 9. RLS and security considerations

- RLS enabled on all three tables.
- Originals stay in the private bucket. Guests receive display derivatives only, through short-lived signed URLs.
- Guest progress updates are accepted only for the Guest's own Invitation, checked by the request guard.
- Pending media are not returned to Guests.
- Edit specs and storage paths must not reveal other Invitations' IDs in a way that allows enumeration. Paths are scoped by Invitation ID, which is a `CONFIRMED` rule; whether Invitation IDs are sensitive is `OPEN QUESTION`.

## 10. Test cases

| ID | Test | Expected |
|---|---|---|
| P4-01 | Create one Album per Invitation | Second album for the same Invitation rejected |
| P4-02 | Add image and video to the same Album | Both accepted |
| P4-03 | Video marked ready without `duration_ms` | Rejected by CHECK |
| P4-04 | Reorder two media in one transaction | Succeeds with deferred unique |
| P4-05 | Set cover to a video | Rejected by transaction check |
| P4-06 | Set cover to a pending or deleted image | Rejected |
| P4-07 | Set cover to media from another Invitation | Rejected by composite FK |
| P4-08 | Current media deleted; a later neighbour exists | Moves to nearest later valid media |
| P4-09 | Equal distance, both sides valid | Chooses the later one |
| P4-10 | Current media deleted; no valid media | `current_media_id` NULL, `video_position_ms` 0 |
| P4-11 | Progress set to another Invitation's media | Rejected by composite FK |
| P4-12 | Guest requests a Pending media | Not returned |
| P4-13 | Original file requested by a Guest | Refused |
| P4-14 | Restore original after crop | Original file unchanged; `edit_spec` cleared |
| P4-15 | Owner trims video | `edit_spec` updated; original unchanged |
| P4-16 | Video reaches end with auto-advance on | Client advances per product rule; progress recorded |
| P4-17 | Upload with limits not yet set | Blocked until ADR-OQ-05 is decided |
| P4-18 | Two-phase delete retry after a Storage failure | Ends `completed` after retry |

## 11. Acceptance criteria

- Tests P4-01 to P4-16 and P4-18 pass with results recorded.
- P4-17 is satisfied only after the upload limits decision is recorded.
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

Dependencies: Phases 2 and 3; Owner decisions on upload limits and processing approach.
