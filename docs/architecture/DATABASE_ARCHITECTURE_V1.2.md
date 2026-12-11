# GRADUATE: Database Architecture V1.2

**Status:** `DRAFT`. The model below is a design. No table is `IMPLEMENTED`. The SQL is illustrative and must be reviewed before any migration is written from it. Nothing here has been run against a database.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [SECURITY_MODEL.md](SECURITY_MODEL.md) · [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md)

## 1. Overview

The model has 18 tables. Table 17 (`rsvp_settings`) was added for the Phase 5 RSVP switch, and table 18 (`shared_memory_settings`) for the Phase 6 Shared Memories switch. Each table is introduced in the phase that creates it (see [the migration plan](../migrations/MIGRATION_PLAN_V1.0.md#phase-table)).

| # | Table | Phase | Purpose |
|---|---|---|---|
| 1 | `owners` | 1 | Owner profile linked to Supabase Auth |
| 2 | `invitations` | 1 | Invitation, Draft content, lifecycle state |
| 3 | `invitation_versions` | 2 | Immutable publish snapshots |
| 4 | `invitation_version_assets` | 2 | Assets referenced by a version |
| 5 | `guests` | 3 | Guest accounts |
| 6 | `guest_sessions` | 3 | Hashed session tokens |
| 7 | `graduate_albums` | 4 | One Album per Invitation |
| 8 | `graduate_media` | 4 | Album media |
| 9 | `guest_album_progress` | 4 | Per-Guest playback position |
| 10 | `rsvp_responses` | 5 | Current RSVP per Guest |
| 11 | `rsvp_history` | 5 | Append-only RSVP change log |
| 12 | `guestbook_messages` | 5 | Guestbook messages |
| 13 | `shared_memory_submissions` | 6 | Guest submissions for Shared Memories |
| 14 | `shared_memory_media` | 6 | Files in a submission |
| 15 | `invitation_assets` | 2 | Uploaded asset metadata |
| 16 | `notifications` | 5 | Owner notifications |
| 17 | `rsvp_settings` | 5 | RSVP open switch per Invitation |
| 18 | `shared_memory_settings` | 6 | Shared Memories submission switch per Invitation |

Business writes from Owner and Guest clients go through Supabase Edge Functions (ADR-012). The frontend does not write business tables through the Supabase Data API. Internal database logic, such as triggers and transactional logic, is not restricted by that decision. RLS policies and database constraints remain defense-in-depth. Reads may use Data API access under RLS. Whether Guest reads may do so is `OPEN QUESTION` (see [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) section 5). The schema in this document is a design and is not deployed. `DRAFT`

## 2. Entity relationships

```mermaid
erDiagram
    OWNERS ||--o{ INVITATIONS : owns
    INVITATIONS ||--o{ INVITATION_VERSIONS : snapshots
    INVITATIONS ||--o{ INVITATION_ASSETS : has
    INVITATION_VERSIONS ||--o{ INVITATION_VERSION_ASSETS : references
    INVITATION_ASSETS ||--o{ INVITATION_VERSION_ASSETS : referenced_by
    INVITATIONS ||--o{ GUESTS : hosts
    GUESTS ||--o{ GUEST_SESSIONS : opens
    INVITATIONS ||--|| GRADUATE_ALBUMS : has
    GRADUATE_ALBUMS ||--o{ GRADUATE_MEDIA : contains
    GUESTS ||--o| GUEST_ALBUM_PROGRESS : tracks
    GUESTS ||--o| RSVP_RESPONSES : answers
    RSVP_RESPONSES ||--o{ RSVP_HISTORY : logs
    GUESTS ||--o| GUESTBOOK_MESSAGES : writes
    INVITATIONS ||--o{ SHARED_MEMORY_SUBMISSIONS : receives
    INVITATIONS ||--o| RSVP_SETTINGS : controls
    INVITATIONS ||--o| SHARED_MEMORY_SETTINGS : controls
    SHARED_MEMORY_SUBMISSIONS ||--o{ SHARED_MEMORY_MEDIA : contains
    OWNERS ||--o{ NOTIFICATIONS : receives
```

The diagram is a logical summary. Composite keys and foreign keys are described in section 4.

## 3. Table definitions

Types and constraints are a design. Column names are the ones used in the brief where it names them.

### 3.1 `owners` (Phase 1)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | Default `gen_random_uuid()` |
| `auth_user_id` | `uuid` UNIQUE NOT NULL, FK `auth.users(id)` `ON DELETE RESTRICT` | Link to the Supabase Auth user. Design only: `PROPOSED`, not deployed |
| `display_name` | `text` | |
| `created_at` / `updated_at` | `timestamptz` NOT NULL | UTC |

### 3.2 `invitations` (Phase 1)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `owner_id` | `uuid` NOT NULL FK `owners(id)` | |
| `status` | `text` NOT NULL | CHECK in `draft`, `published`, `keepsake`, `closed` |
| `closed_from_status` | `text` NULL | CHECK in `published`, `keepsake`; must be NULL unless `status = 'closed'` |
| `published_version_id` | `uuid` NULL | Composite FK added in Phase 2 (see section 4.3) |
| `draft_content` | `jsonb` NOT NULL DEFAULT `'{}'`, CHECK JSON object | Draft stored separately from versions `DRAFT` |
| `draft_revision` | `bigint` NOT NULL DEFAULT 0, CHECK `>= 0` | Incremented on each successful Draft save `DRAFT` |
| `event_date` | `date` | Graduation date in the event timezone `DRAFT` |
| `event_timezone` | `text` NOT NULL | IANA name, for example `Asia/Ho_Chi_Minh` |
| `created_at` / `updated_at` | `timestamptz` NOT NULL | |

Constraints `DRAFT`:

- `UNIQUE (id, owner_id)`, used as the target for composite foreign keys that must prove ownership.
- `CHECK ((status = 'closed') = (closed_from_status IS NOT NULL))`.
- A Draft cannot become `closed`. In Phase 1 this is enforced by the `BEFORE UPDATE` guard `private.guard_invitation_status()`, which runs before the row's CHECK constraints are evaluated. The CHECK on `closed_from_status` is a second layer. The Phase 2 transition function covers the full lifecycle and extends this guard; see [PHASE_2.md](../implementation/PHASE_2.md). `DRAFT`
- `event_timezone` must be a valid IANA zone. The check is a validation trigger, `private.check_event_timezone()`, which checks `pg_catalog.pg_timezone_names`, because a CHECK cannot express it. Defined in [PHASE_0_1.md](../implementation/PHASE_0_1.md#15-sql-design). `DRAFT`

### 3.2a Phase 1 access model `PROPOSED`

- `owners_select_own` on `owners` and `invitations_select_own` on `invitations` are the only policies. Both are `SELECT` for `authenticated` and owner-scoped.
- There are no client `INSERT`, `UPDATE` or `DELETE` privileges or policies in Phase 1.
- `PUBLIC`, `anon` and `authenticated` are revoked. `authenticated` is granted `SELECT` only.
- Writes go through Edge Functions that use `service_role` and perform their own checks.

The policy text, privilege statements and tests are in [PHASE_0_1.md](../implementation/PHASE_0_1.md#17-authorization-model-for-phase-1).

### 3.3 `invitation_versions` (Phase 2)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` | `uuid` NOT NULL FK `invitations(id)` | |
| `version_number` | `integer` NOT NULL | `UNIQUE (invitation_id, version_number)` |
| `content` | `jsonb` NOT NULL | Snapshot of Invitation content, including A Little Message reference |
| `restored_from_version_id` | `uuid` NULL | Set when this version was created by restore |
| `created_by_owner_id` | `uuid` NOT NULL | Composite FK `(invitation_id, created_by_owner_id)` to `invitations (id, owner_id)`, `ON DELETE RESTRICT`. Proves the creator owns the Invitation `DRAFT` |
| `created_at` | `timestamptz` NOT NULL | |

Constraints `DRAFT`:

- `UNIQUE (invitation_id, id)`.
- `FOREIGN KEY (invitation_id, restored_from_version_id) REFERENCES invitation_versions (invitation_id, id)`.
- `FOREIGN KEY (invitation_id, created_by_owner_id) REFERENCES invitations (id, owner_id) ON DELETE RESTRICT`. This requires `invitations` to have `UNIQUE (id, owner_id)`. Preflight checks are in [PHASE_2.md](../implementation/PHASE_2.md#41-preflight-checks-draft). `DRAFT`
- Immutability: a trigger rejects `UPDATE` and `DELETE` on this table.

### 3.4 `invitation_assets` (Phase 2)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` | `uuid` NOT NULL FK | |
| `kind` | `text` NOT NULL | Values to be confirmed; for example `image`, `video`, `audio` `OPEN QUESTION` |
| `storage_bucket` / `storage_path` | `text` NOT NULL | Path scoped by Invitation ID |
| `mime_type` / `byte_size` | `text` / `bigint` | No limits set (upload limits are `OPEN QUESTION`) |
| `deletion_status` | `text` NOT NULL DEFAULT `'none'` | See section 5 |
| `deleted_at` | `timestamptz` NULL | |
| `created_at` | `timestamptz` NOT NULL | |

Constraints `DRAFT`: `UNIQUE (invitation_id, id)`.

### 3.5 `invitation_version_assets` (Phase 2)

| Column | Type | Notes |
|---|---|---|
| `invitation_id` | `uuid` NOT NULL | |
| `version_id` | `uuid` NOT NULL | |
| `asset_id` | `uuid` NOT NULL | |

- PK `(version_id, asset_id)`.
- `FOREIGN KEY (invitation_id, version_id) REFERENCES invitation_versions (invitation_id, id)`.
- `FOREIGN KEY (invitation_id, asset_id) REFERENCES invitation_assets (invitation_id, id) ON DELETE RESTRICT`.

An asset referenced by any version cannot be removed. This implements the confirmed rule that assets used by an old version remain available.

### 3.6 `guests` (Phase 3)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` | `uuid` NOT NULL FK `invitations(id)` | |
| `name` | `text` NOT NULL | Display name |
| `normalized_name` | `text` NOT NULL | Normalization rule `OPEN QUESTION` |
| `password_hash` | `text` NOT NULL | Argon2id is `PROPOSED`; see [SECURITY_MODEL.md](SECURITY_MODEL.md#51-password-hashing) |
| `status` | `text` NOT NULL | CHECK in `active`, `locked`, `deleted` |
| `created_at` / `updated_at` | `timestamptz` NOT NULL | |

Constraints `DRAFT`:

- `UNIQUE (invitation_id, id)`, for composite foreign keys.
- Name uniqueness within an Invitation depends on the `OPEN QUESTION` about deleted-name reuse (ADR-OQ-01). No variant is chosen. After the Owner decides, exactly one of the following is applied:

```sql
-- Variant A: deleted names are never reused (not chosen)
-- CREATE UNIQUE INDEX uq_guests_name
--   ON public.guests (invitation_id, normalized_name);

-- Variant B: deleted names may be reused (not chosen)
-- CREATE UNIQUE INDEX uq_guests_active_name
--   ON public.guests (invitation_id, normalized_name)
--   WHERE status <> 'deleted';
```

Normalization rules (ADR-OQ-06) also remain open, so `normalized_name` has no defined value yet. See [PHASE_3.md](../implementation/PHASE_3.md).

### 3.7 `guest_sessions` (Phase 3)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` | `uuid` NOT NULL | |
| `guest_id` | `uuid` NOT NULL | |
| `token_hash` | `text` NOT NULL UNIQUE | Only the hash is stored; raw tokens are never stored |
| `created_at` | `timestamptz` NOT NULL | |
| `expires_at` | `timestamptz` NOT NULL | Duration is `OPEN QUESTION` (1, 7 or 30 days) |
| `revoked_at` | `timestamptz` NULL | |

`FOREIGN KEY (invitation_id, guest_id) REFERENCES guests (invitation_id, id)`.

### 3.8 `graduate_albums` (Phase 4)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` | `uuid` NOT NULL UNIQUE | One Album per Invitation |
| `title` / `introduction` | `text` | |
| `cover_media_id` | `uuid` NULL | Circular reference, see section 4.4 |
| `created_at` / `updated_at` | `timestamptz` NOT NULL | |

### 3.9 `graduate_media` (Phase 4)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` | `uuid` NOT NULL | |
| `album_id` | `uuid` NOT NULL | |
| `media_type` | `text` NOT NULL | `image` or `video` |
| `processing_status` | `text` NOT NULL | Includes `ready`; full set `DRAFT` |
| `sort_order` | `integer` NOT NULL | Reorder must be safe |
| `duration_ms` | `integer` NULL | Required for ready videos |
| `edit_spec` | `jsonb` NOT NULL DEFAULT `'{}'` | Crop, rotate, trim, thumbnail; original is never changed |
| `original_storage_path` | `text` NOT NULL | Preserved original; private. Matches PHASE_4 section 4. `DRAFT` |
| `display_storage_path` | `text` NULL | Display derivative; NULL until generated. Derivative generation never overwrites the original. `DRAFT` |
| `deletion_status` / `deleted_at` | | See section 5 |

Constraints `DRAFT`:

- `UNIQUE (invitation_id, id)`.
- `FOREIGN KEY (invitation_id, album_id) REFERENCES graduate_albums (invitation_id, id)`. `graduate_albums` must therefore also declare `UNIQUE (invitation_id, id)`, in addition to its one-album-per-Invitation constraint on `invitation_id`.
- `UNIQUE (album_id, sort_order) DEFERRABLE INITIALLY DEFERRED`, so that a reorder can run in one transaction.
- `CHECK (media_type <> 'video' OR processing_status <> 'ready' OR duration_ms IS NOT NULL)`.
- The cover must be an image, ready and not deleted. This is validated in the transaction that sets the cover (Phase 4).
- Rows are never hard-deleted. The cover and progress FKs use the default `NO ACTION`, so deletion is status-based (section 5). `DRAFT`

### 3.10 `guest_album_progress` (Phase 4)

| Column | Type | Notes |
|---|---|---|
| `invitation_id` | `uuid` NOT NULL | |
| `guest_id` | `uuid` NOT NULL | |
| `current_media_id` | `uuid` NULL | |
| `video_position_ms` | `integer` NOT NULL DEFAULT 0 | |
| `auto_advance` | `boolean` NOT NULL DEFAULT false | |
| `updated_at` | `timestamptz` NOT NULL | |

- PK `(invitation_id, guest_id)`: one progress row per Guest and Invitation.
- `FOREIGN KEY (invitation_id, guest_id) REFERENCES guests (invitation_id, id)`.
- `FOREIGN KEY (invitation_id, current_media_id) REFERENCES graduate_media (invitation_id, id)`.
- `CHECK (current_media_id IS NOT NULL OR video_position_ms = 0)`.

### 3.11 `rsvp_responses` (Phase 5)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` / `guest_id` | `uuid` NOT NULL | |
| `response` | `text` NOT NULL | CHECK in `attending`, `not_attending`, `maybe` |
| `updated_at` | `timestamptz` NOT NULL | |

- `UNIQUE (invitation_id, guest_id)`: one current response per Guest and Invitation.
- `UNIQUE (invitation_id, id)` and `UNIQUE (id, guest_id)`, used by history.
- `FOREIGN KEY (invitation_id, guest_id) REFERENCES guests (invitation_id, id)`.

### 3.11a `rsvp_settings` (Phase 5)

| Column | Type | Notes |
|---|---|---|
| `invitation_id` | `uuid` PK, FK `invitations(id)` | One row per Invitation |
| `rsvp_open` | `boolean` NOT NULL | Owner open and close switch. Default and row creation time are `OPEN QUESTION` |
| `updated_at` | `timestamptz` NOT NULL | |

RSVP writes require `rsvp_open = true` and an Invitation in `published` (PRODUCT_SPEC sections 4 and 7). The switch does not replace the lifecycle check. The table is in Phase 5 and not Phase 1, as the Phase 5 brief requires. `DRAFT`

### 3.12 `rsvp_history` (Phase 5)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` / `rsvp_response_id` / `guest_id` | `uuid` NOT NULL | |
| `previous_response` / `new_response` | `text` | |
| `changed_at` | `timestamptz` NOT NULL | |

- `FOREIGN KEY (invitation_id, rsvp_response_id) REFERENCES rsvp_responses (invitation_id, id)`.
- `FOREIGN KEY (rsvp_response_id, guest_id) REFERENCES rsvp_responses (id, guest_id)`. This proves the Guest matches the response.
- Append-only: a trigger rejects `UPDATE` and `DELETE`.
- Whether the first response writes a history row (with `previous_response` NULL) is `OPEN QUESTION`.

### 3.13 `guestbook_messages` (Phase 5)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` / `guest_id` | `uuid` NOT NULL | |
| `body` | `text` NOT NULL | CHECK `char_length(body) BETWEEN 1 AND 500` |
| `status` | `text` NOT NULL | CHECK in `pending`, `approved`, `hidden`, `deleted` |
| `is_pinned` | `boolean` NOT NULL DEFAULT false | Pinning rules `OPEN QUESTION` |
| `created_at` / `updated_at` | `timestamptz` NOT NULL | |

Constraints:

```sql
-- CONFIRMED in the product brief
CREATE UNIQUE INDEX uq_guestbook_active_guest
ON public.guestbook_messages (invitation_id, guest_id)
WHERE status <> 'deleted';
```

`hidden` is not `deleted`, so a hidden message still blocks a new one, as the product rules require. `FOREIGN KEY (invitation_id, guest_id) REFERENCES guests (invitation_id, id)`.

The `rejected` status is not added, per the confirmed decision.

### 3.14 `shared_memory_submissions` (Phase 6)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` / `guest_id` | `uuid` NOT NULL | |
| `status` | `text` NOT NULL | `pending`, `approved`, `rejected` confirmed; `withdrawn` and `deleted` status names `PROPOSED` (their actions are confirmed); `draft` `PROPOSED`, only if the staging option is chosen. See [PHASE_6.md](../implementation/PHASE_6.md) section 6 |
| `consent_given_at` | `timestamptz` NOT NULL | Consent is required before submission |
| `rejection_reason` | `text` NULL | Required when rejected |
| `reviewed_by_owner_id` | `uuid` NULL | Must belong to the Invitation's owner |
| `reviewed_at` / `created_at` | `timestamptz` | |
| `sort_order` | `integer` NULL | Ordering of approved content |

Constraints `DRAFT`:

- `FOREIGN KEY (invitation_id, guest_id) REFERENCES guests (invitation_id, id)`.
- `FOREIGN KEY (invitation_id, reviewed_by_owner_id) REFERENCES invitations (id, owner_id)`. This is how the confirmed rule is enforced: the reviewer must be the owner of the same Invitation. A reviewer who owns a different Invitation fails the key check.
- `UNIQUE (invitation_id, id)`.

### 3.14a `shared_memory_settings` (Phase 6)

| Column | Type | Notes |
|---|---|---|
| `invitation_id` | `uuid` PK, FK `invitations(id)` | One row per Invitation |
| `memories_submission_open` | `boolean` NOT NULL | Owner switch for new submissions. Default and row creation time are `OPEN QUESTION` |
| `updated_at` | `timestamptz` NOT NULL | |

Submissions need the Invitation to be `published` and this switch to be true (PHASE_6 section 7.1). The table is in Phase 6, not Phase 1. `DRAFT`

### 3.15 `shared_memory_media` (Phase 6)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `invitation_id` / `submission_id` | `uuid` NOT NULL | |
| `media_type` | `text` NOT NULL | `image` or `video` |
| `original_storage_path` | `text` | Preserved original file. Never overwritten by derivative generation (ADR-013). Nullability and population timing: `OPEN QUESTION` |
| `display_storage_path` | `text` | Optimized derivative intended for display (ADR-013). Nullability and population timing: `OPEN QUESTION` |
| `mime_type` / `byte_size` | | Validation limits `OPEN QUESTION` |
| `sort_order` | `integer` NOT NULL | |
| `deletion_status` / `deleted_at` | | See section 5 |

`FOREIGN KEY (invitation_id, submission_id) REFERENCES shared_memory_submissions (invitation_id, id)`. A media row cannot exist before its submission row, so the upload sequence creates the parent first (PHASE_6 section 6). `DRAFT`

Both fields belong to this table (ADR-013). The table has no media processing status field and no verification state field. ADR-013 requires an uploaded object to be verified before the media is treated as ready, but how that state is recorded is `OPEN QUESTION`, and no column is added for it here. Moderation status is on `shared_memory_submissions` (3.14). It is separate from media processing readiness (ADR-013).

### 3.16 `notifications` (Phase 5)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `owner_id` / `invitation_id` | `uuid` NOT NULL | |
| `type` | `text` NOT NULL | Event types `OPEN QUESTION` |
| `payload` | `jsonb` NOT NULL DEFAULT `'{}'` | Must not contain secrets or raw tokens |
| `dedupe_key` | `text` NOT NULL UNIQUE | Idempotency for retries |
| `read_at` | `timestamptz` NULL | |
| `created_at` | `timestamptz` NOT NULL | |

`FOREIGN KEY (invitation_id, owner_id) REFERENCES invitations (id, owner_id)`.

## 4. Relational integrity rules

### 4.1 Composite foreign keys

Every table that references a child of an Invitation carries `invitation_id` and uses a composite foreign key with the parent's `(invitation_id, id)`. This prevents a row from pointing at data in another Invitation, which is the core cross-Invitation rule. `DRAFT`

### 4.2 Ownership keys

`invitations` has `UNIQUE (id, owner_id)`. Tables that record an owner's action on an Invitation use `(invitation_id, owner_id)` against it.

### 4.3 `published_version_id`

Added in Phase 2 after `invitation_versions` exists, to avoid a circular create order:

```sql
-- DRAFT: Phase 2
ALTER TABLE public.invitations
  ADD CONSTRAINT fk_invitations_published_version
  FOREIGN KEY (id, published_version_id)
  REFERENCES public.invitation_versions (invitation_id, id);
```

`published_version_id` is `NULL` until the first publish. The composite key guarantees that the version belongs to the same Invitation.

### 4.4 Circular reference between `graduate_albums` and `graduate_media`

`graduate_albums.cover_media_id` references `graduate_media`, and `graduate_media.album_id` references `graduate_albums`. The circle is broken by:

1. Creating both tables without the cover constraint.
2. Adding the constraint as `DEFERRABLE INITIALLY DEFERRED` so that the album and its first media can be created in one transaction.

```sql
-- DRAFT: Phase 4
ALTER TABLE public.graduate_albums
  ADD CONSTRAINT fk_albums_cover_media
  FOREIGN KEY (invitation_id, cover_media_id)
  REFERENCES public.graduate_media (invitation_id, id)
  DEFERRABLE INITIALLY DEFERRED;
```

Cover validation (image, ready, not deleted) is enforced in the transaction that sets the cover.

### 4.5 Append-only and immutable tables

`invitation_versions` and `rsvp_history` reject `UPDATE` and `DELETE` through triggers. Corrections are made by new rows. `DRAFT`

### 4.6 Lifecycle data retention `CONFIRMED` rules, mechanism `DRAFT`

These rules come from PRODUCT_SPEC section 4:

- A Draft cannot be closed directly.
- Invitations never expire or are deleted automatically.
- Closing never deletes data. The URL is unchanged.
- A closed Invitation can return only to the state stored in `closed_from_status`. Section 3.2 constrains this.
- Keepsake disables RSVP, Guestbook, Countdown, Shared Memories submissions and uploads. This is a feature rule and does not delete existing rows.

Restore creates a new version and does not change other domain tables (ADR-004, ADR-008). Whether Shared Memories submissions are refused while Closed is `DRAFT` (PHASE_6 section 8.1) and is not yet confirmed.

## 5. Two-phase deletion for media

Database records and Storage files do not share one transaction, so a record cannot be deleted before its file. The process is:

| Step | Database change | Storage action |
|---|---|---|
| 1 | `deletion_status = 'pending'` | none |
| 2 | none | delete the file(s) |
| 3 | `deletion_status = 'completed'`, `deleted_at = now()` | none |
| On error | `deletion_status = 'failed'` | retry from step 2 |

A retry job picks up `pending` and `failed` rows. Asset rows referenced by an immutable version (`invitation_version_assets`) are never deleted, per section 3.5. `DRAFT`

## 6. Draft revision

`draft_revision` is a `bigint` NOT NULL DEFAULT 0 on `invitations`.

- Each successful Draft save increments it.
- A Draft save or Publish supplies the revision the editor loaded. The update runs as `UPDATE ... WHERE id = $1 AND draft_revision = $2`.
- Zero rows updated means the editor is stale; the request is rejected.

```sql
-- DRAFT: illustrative Draft save
UPDATE public.invitations
SET draft_content = $3,
    draft_revision = draft_revision + 1,
    updated_at = now()
WHERE id = $1
  AND draft_revision = $2;
```

## 7. Album progress fallback

When the current media is deleted, the server selects the nearest valid media in the same Album and Invitation, where valid means `processing_status = 'ready'` and not deleted. Distance is measured by `sort_order`. On a tie, the media after the deleted one wins. If none exists, `current_media_id` is set to NULL and `video_position_ms` to 0. `CONFIRMED` rule; `DRAFT` implementation.

- "Not deleted" is read as `deletion_status = 'none'`, so `pending`, `failed` and `completed` rows are never selected (`DRAFT`, to confirm).
- The fallback runs in the same transaction as the step 1 change in section 5, as ADR-006 requires.
- `video_position_ms` after a fallback to a different non-null media is `OPEN QUESTION`.

## 8. Timestamps and identifiers

- Primary keys are `uuid`.
- All timestamps are `timestamptz` in UTC.
- `event_timezone` stores the IANA name. Countdown calculations convert to that zone at read time.

## 9. Open items

| Item | Status |
|---|---|
| Guest name reuse after deletion | `OPEN QUESTION` |
| Session duration and storage | `OPEN QUESTION` |
| Guestbook Owner delete state and restore target | `OPEN QUESTION` |
| Upload size, count, MIME and duration limits | `OPEN QUESTION` |
| Shared Memories page layout rules | `OPEN QUESTION` |
| Withdrawn and Deleted shared-memory status names | `PROPOSED` |
| Shared Memories staging: `draft` status or a separate upload-session table | `OPEN QUESTION` (not chosen) |
| Shared Memories staging, failed-upload and cleanup retention | `OPEN QUESTION` |
| `memories_submission_open` default and row creation | `OPEN QUESTION` |
| RSVP default open state and `rsvp_settings` row creation | `OPEN QUESTION` |
| Whether the first RSVP response writes a history row | `OPEN QUESTION` |
| Cover media deleted: what `cover_media_id` becomes | `OPEN QUESTION` |
| Reorder: whether deleted rows are renumbered | `OPEN QUESTION` |
| `video_position_ms` after fallback to another video | `OPEN QUESTION` |
| Guestbook: Owner hide of a pending message; restore of a Deleted message | `OPEN QUESTION` |
| Shared Memories original and display path nullability and population timing | `OPEN QUESTION` |
| Shared Memories verification: trigger, performing component, and how verified state is recorded | `OPEN QUESTION` |
| Media processing readiness for Shared Memories media (no field defined) | `OPEN QUESTION` |
| Whether Guest reads use Edge Functions only or RLS-protected Data API access | `OPEN QUESTION` |
| Permitted operations per Invitation lifecycle state for Edge Function writes (ADR-OQ-18) | `OPEN QUESTION` |
| Signed URL lifetime, revocation and outstanding URL behaviour | `OPEN QUESTION` |
| Orphan-file cleanup and rejected-file retention | `OPEN QUESTION` |
| Video transcoding and derivative-generation infrastructure | `OPEN QUESTION` |
