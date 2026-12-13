# GRADUATE: Architecture Decisions

Decision log. Entries marked `CONFIRMED` were approved by the Owner. Entries marked `PROPOSED` are not decisions and must not be treated as such. Open items are listed separately.

Related: [SYSTEM_ARCHITECTURE.md](../architecture/SYSTEM_ARCHITECTURE.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md)

## Confirmed decisions

### ADR-001: Guest authentication uses Edge Functions

- **Status:** `CONFIRMED`
- **Context:** Guests do not have Supabase Auth accounts. They are created by Owners and cannot self-register.
- **Decision:** Guest authentication is implemented as Edge Functions that issue custom Guest sessions.
- **Consequences:** Guests have no direct database role. Every Guest request passes through an Edge Function that checks Guest, Invitation and account status. Session design is subject to the open items in ADR-OQ-02 and ADR-OQ-03.
- **Related documents:** [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md), [PHASE_3.md](../implementation/PHASE_3.md)

### ADR-002: Content model uses immutable publish snapshots

- **Status:** `CONFIRMED`
- **Context:** Owners need to see past published content and to restore it without losing history.
- **Decision:** Each Publish creates an immutable snapshot in `invitation_versions`. Old versions are never overwritten.
- **Consequences:** Draft is stored separately. Assets referenced by an old version must be retained. Immutability is enforced by a database trigger `DRAFT`.
- **Related documents:** [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md), [PHASE_2.md](../implementation/PHASE_2.md)

### ADR-003: Notifications appear only on the Owner Dashboard

- **Status:** `CONFIRMED`
- **Context:** The product needs owner awareness of guest activity, without a realtime requirement.
- **Decision:** Notifications are shown only on the Owner Dashboard. Realtime delivery is not part of this version.
- **Consequences:** No Realtime channel is designed or built. Notification writes must be idempotent so that retries do not create duplicates `DRAFT`.
- **Related documents:** [PHASE_5.md](../implementation/PHASE_5.md)

### ADR-004: Restore mode is `invitation_only`

- **Status:** `CONFIRMED`
- **Context:** Restoring an older version must not disturb guest activity or Album data.
- **Decision:** Restore mode is `invitation_only`. Restore changes only Invitation content. It does not change Album, Album progress, RSVP, Guestbook, Shared Memories, Guest sessions or Notifications.
- **Consequences:** The restore service writes one new version and touches no other domain table. The brief does not define the term `invitation_only` beyond this rule; any broader meaning is `OPEN QUESTION`.
- **Related documents:** [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#5-publish-draft-and-version-history), [PHASE_2.md](../implementation/PHASE_2.md)

### ADR-005: Deleted Guestbook messages can be resent; the record is kept

- **Status:** `CONFIRMED`
- **Context:** A Guest may delete a Pending message and want to post a new one. Hidden messages must keep blocking new messages.
- **Decision:** When a Guest deletes a Pending message, the record is kept with status `deleted` and the Guest may send a new message later. A Hidden message still counts as existing. No `rejected` status is added. The partial unique index is `WHERE status <> 'deleted'`.
- **Consequences:** The `guestbook_messages` table keeps deleted rows. Queries for the Guestbook must filter by status.
- **Related documents:** [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#8-guestbook), [PHASE_5.md](../implementation/PHASE_5.md)

### ADR-006: Album progress falls back to the nearest valid media

- **Status:** `CONFIRMED`
- **Context:** A Guest's current media can be deleted by the Owner.
- **Decision:** The Guest moves to the nearest valid media by `sort_order`. On a tie, the media after it is preferred. If none remains, `current_media_id` is NULL and `video_position_ms` is 0.
- **Consequences:** Album progress logic runs on the server in the same transaction as the media deletion's state change. Valid means `ready` and not deleted, in the same Album and Invitation.
- **Related documents:** [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#93-deletion-fallback), [PHASE_4.md](../implementation/PHASE_4.md)

### ADR-007: Upload limits are deferred

- **Status:** `CONFIRMED` (the decision to defer)
- **Context:** The limits depend on upload design, which has not been done.
- **Decision:** No file count, size, video duration or MIME allowlist is set in this version. The limits are decided at the upload design stage.
- **Consequences:** Phases 4 and 6 cannot be built to final limits. Any value found in code or docs before the decision is a placeholder and must be marked as such.
- **Related documents:** [PHASE_4.md](../implementation/PHASE_4.md), [PHASE_6.md](../implementation/PHASE_6.md)

### ADR-008: Restoring a version creates a new version

- **Status:** `CONFIRMED`
- **Context:** History must stay intact, so an old version can never be edited to match a restored state.
- **Decision:** Restore copies content from an earlier version into a new version with `restored_from_version_id` set.
- **Consequences:** Version numbers only increase. The restore chain is visible in the history.
- **Related documents:** [PHASE_2.md](../implementation/PHASE_2.md)

### ADR-009: Frontend stack

- **Status:** `CONFIRMED` (Owner, 2026-12-11). Resolves the framework part of ADR-OQ-12.
- **Decision:** Vite, React, TypeScript, React Router, Tailwind CSS with CSS variable design tokens, Radix UI primitives where appropriate, TanStack Query, Zod, Vitest with React Testing Library, Playwright, and GitHub Actions. The build must stay compatible with GitHub Pages; no hosting migration.
- **Consequences:** Guest session storage (ADR-OQ-03) must take GitHub Pages into account: it serves static files only, so it cannot proxy requests to make a Supabase cookie first-party.

### ADR-010: Brand palette

- **Status:** `CONFIRMED` (Owner, 2026-12-11) for the direction.
- **Decision:** Soft Kawaii: white, soft white, warm cream, baby pink, blush pink, dusty rose, and mocha or deep brown for text. No lavender.
- **Consequences:** The exact token values, typefaces and component styling in `src/shared/styles/` are `PROPOSED` until reviewed.

### ADR-011: Countdown after the graduation date

- **Status:** `CONFIRMED` (Owner, 2026-12-11)
- **Decision:** During the graduation date in the event timezone, the countdown shows a celebration state. After that date ends, it shows "Sự kiện đã diễn ra".
- **Consequences:** The schema stores a date without a time, so the countdown targets 00:00 of the event date in the event timezone.

### ADR-012: Business writes through Supabase Edge Functions

- **Status:** `CONFIRMED` (Owner, 2026-12-11)
- **Context:** Owners and Guests both change data in the product. The frontend must not be the authority for business mutations.
- **Decision:**
  1. All client-originated business writes from both Owner and Guest go through Supabase Edge Functions.
  2. The frontend does not directly mutate business tables through the Supabase Data API.
  3. Reads may use suitable Supabase client or Data API access with RLS.
  4. Edge Functions authenticate and authorize the caller before performing a business mutation.
  5. RLS and database constraints remain defense-in-depth. Edge Functions do not replace them.
  6. `service_role` and other privileged secrets are never exposed to the frontend.
  7. Any privileged server-side operation performs explicit authorization checks.
  8. This decision does not prohibit internal database operations such as triggers or transactional database logic.
  9. Direct binary upload to Storage, using a signed upload URL issued by an authorized Edge Function, is permitted under the upload flow in ADR-013.
- **Consequences:**
  - Business database writes are routed through Edge Functions. Binary file upload may go directly from the frontend to Storage using an authorized signed upload URL. These are different concerns and are not in conflict.
  - Read access is not restricted by this ADR. Whether Guest reads remain Edge-Function-only or may use RLS-protected Data API reads is an `OPEN QUESTION`.
  - Which operations each Invitation lifecycle state permits for Edge Function writes is `OPEN QUESTION` (ADR-OQ-18). This ADR does not resolve it.
- **Related documents:** [SYSTEM_ARCHITECTURE.md](../architecture/SYSTEM_ARCHITECTURE.md), [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md), [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md)

### ADR-013: Shared Memories original and display storage paths

- **Status:** `CONFIRMED` (Owner, 2026-12-11)
- **Context:** Shared Memories media needs a preserved original file and a separate optimized file for display. Upload authorization and binary transfer must be separated.
- **Decision:**
  1. The `shared_memory_media` table distinguishes `original_storage_path` from `display_storage_path`.
  2. Both fields belong to `shared_memory_media`.
  3. `original_storage_path` identifies the preserved original uploaded file.
  4. `display_storage_path` identifies the optimized derivative intended for display.
  5. The original file is not overwritten by derivative generation.
  6. The frontend requests upload authorization from an Edge Function.
  7. The Edge Function authenticates and authorizes the caller, validates the applicable upload rules, and issues a signed upload URL.
  8. The frontend uploads the binary file directly to Supabase Storage using that URL.
  9. Issuing a signed upload URL does not by itself prove that the upload completed successfully.
  10. The upload flow must eventually verify the uploaded object before treating the media item as ready for subsequent processing or display.
- **Consequences:**
  - The two-field distinction is confirmed. It is not a choice between one field and two.
  - Moderation state (Pending, Approved, Rejected) and media processing state (whether an original or display derivative has been successfully processed and is available) are separate concerns. This ADR does not introduce a status column or table for either.
  - Not decided by this ADR, and still `OPEN QUESTION`: upload limits, file size, MIME allowlist and video duration; signed URL lifetime, revocation limitations and outstanding URL behaviour after permission changes; media-processing lifecycle, retry and failure handling; orphan-file cleanup; rejected-file retention; video transcoding and derivative-generation infrastructure; the exact path format and bucket naming; and Guest authentication and session verification details.
- **Related documents:** [PHASE_6.md](../implementation/PHASE_6.md), [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md), [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md)

### ADR-014: Owner and Guest sign-in methods

- **Status:** `CONFIRMED` (Owner, 2026-12-13)
- **Context:** Owners manage invitations and content. Guests open an invitation link and must not see any Owner login page or sign-up entry point.
- **Decision:**
  1. Owners sign in with email and password through Supabase Auth. Magic Link is not used.
  2. Guests have no Supabase Auth account. Each Guest has a name and a password set by the Owner for that Guest, under ADR-001.
  3. Guest names may repeat within the same Invitation. A new or changed Guest password must not match an existing Guest in the same Invitation that has the same name. The Owner receives an error in that case.
  4. Guest sessions last 30 days. This answers ADR-OQ-02 for the Guest session.
  5. Only the Owner may change a Guest password. Guests cannot change their own password. This answers ADR-OQ-04.
- **Consequences:**
  - Guest identity is the pair of name and password within one Invitation, so duplicate names are allowed only when the passwords differ.
  - The "same name and same password" check must run in an Edge Function that verifies against the existing Guests with that name. A database unique index cannot check it, because password hashes are salted and cannot be compared directly.
  - Not decided by this ADR, and still `OPEN QUESTION`: whether a deleted Guest's name can be reused (ADR-OQ-01); session storage in memory or HttpOnly cookie (ADR-OQ-03); name normalization rules (ADR-OQ-06); lockout threshold (ADR-OQ-13); the Deno compatibility check for the Guest password hashing algorithm, Argon2id (ADR-P01, confirmed by the Owner).
- **Related documents:** [ADR-001](#adr-001-guest-authentication-uses-edge-functions), [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md), [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md)

## Proposed decisions (not confirmed)

These are design proposals. Each stays `PROPOSED` until the Owner confirms it and it is moved to the confirmed list.

| ID | Proposal | Status |
|---|---|---|
| ADR-P01 | Use Argon2id for Guest passwords, subject to Deno compatibility verification | `CONFIRMED` (Owner, 2026-12-13). Deno check passed locally with Deno 2.9.9 and `npm:hash-wasm@4.13.0` (hash and verify, correct and wrong password). Still to verify on the Supabase Edge Runtime (memory and CPU limits) before the Edge Function ships |
| ADR-P02 | Use three private Storage buckets: `graduate-media`, `shared-memories`, `invitation-assets` | `PROPOSED` |
| ADR-P03 | Use a two-phase, retryable deletion for database records and Storage files | `DRAFT` (design rule from the brief; mechanism to confirm) |
| ADR-P04 | Use `draft_revision` optimistic concurrency for Draft saves and Publish | `DRAFT` |
| ADR-P05 | Shared Memories statuses `withdrawn` and `deleted` in addition to the confirmed ones | `PROPOSED` |
| ADR-P06 | Store Guest session tokens as SHA-256 hashes (HMAC-SHA256 not chosen). The token is random; only its SHA-256 hash is stored in `guest_sessions.token_hash` | `CONFIRMED` (Owner, 2026-12-13) |
| ADR-P07 | Phase 1 Owner read-only RLS model: `owners_select_own` and `invitations_select_own`, both `SELECT` to `authenticated`; no client write policy. See [PHASE_0_1.md](../implementation/PHASE_0_1.md#171-owner-read-policies-proposed) | `PROPOSED` pending review |
| ADR-P08 | Phase 1 privilege model: revoke from `PUBLIC`, `anon` and `authenticated`; grant `SELECT` only to `authenticated`. See [PHASE_0_1.md](../implementation/PHASE_0_1.md#172-privileges-draft) | `PROPOSED` pending review |
| ADR-P09 | Enforce Draft-to-Closed in Phase 1 with a `BEFORE UPDATE` guard, rather than only in the Phase 2 transition function. The rule itself is `CONFIRMED` (PRODUCT_SPEC section 4, "Additional rules"); the placement is `PROPOSED` | `PROPOSED` |
| ADR-P10 | `owners.auth_user_id` references `auth.users(id)` with `ON DELETE RESTRICT` | `PROPOSED` |

## Open questions

Each item must be decided by the Owner. Nobody may decide them on the Owner's behalf.

| ID | Question | Affects | Status |
|---|---|---|---|
| ADR-OQ-01 | Can a deleted Guest's name be reused within the same Invitation? | Guests, unique index | `OPEN QUESTION` |
| ADR-OQ-02 | Guest session duration: 1, 7 or 30 days? | Phase 3 | `ANSWERED by Owner (2026-12-13): 30 days, see ADR-014` |
| ADR-OQ-03 | Session storage: memory or HttpOnly Secure cookie? | Phase 3, client | `OPEN QUESTION` |
| ADR-OQ-04 | Can the Owner only, or both Owner and Guest, change a Guest password? | Phase 3 | `ANSWERED by Owner (2026-12-13): Owner only, see ADR-014` |
| ADR-OQ-05 | Upload limits: file count, size, video duration, MIME allowlist | Phases 4, 6 | `OPEN QUESTION` |
| ADR-OQ-06 | Guest name normalization rules, including Vietnamese diacritics | Guests | `OPEN QUESTION` |
| ADR-OQ-07 | Guestbook: state after Owner delete, and state a Hidden message returns to | Phase 5 | `OPEN QUESTION` |
| ADR-OQ-08 | Guestbook pinning: approved only? limit on number of pins? | Phase 5 | `OPEN QUESTION` |
| ADR-OQ-09 | Shared Memories page layout: how submissions map to pages | Phase 6 | `OPEN QUESTION` |
| ADR-OQ-10 | Notification event types and triggers | Phase 5 | `OPEN QUESTION` |
| ADR-OQ-11 | A Little Message audio formats and size | Owner content | `OPEN QUESTION` |
| ADR-OQ-12 | Design system details: exact token values, typefaces, component styling. The framework is decided (ADR-009) and the palette direction (ADR-010) | Frontend | `OPEN QUESTION` |
| ADR-OQ-13 | Lockout threshold and signed URL lifetime | Phase 3, Phase 4 | `OPEN QUESTION` |
| ADR-OQ-14 | Meaning of "invitation_only" restore mode beyond ADR-004 | Phase 2 | `OPEN QUESTION` |
| ADR-OQ-15 | Slug: format, generation, uniqueness scope (global or per Owner), mutability after publish, reserved words, and whether it is public. Routing is not defined in the product docs | Phase 1 schema, routing | `OPEN QUESTION` |
| ADR-OQ-16 | Whether a new Invitation may be inserted directly with status `closed` | Phase 1 schema | `OPEN QUESTION` |
| ADR-OQ-17 | Owner account deletion behaviour, given `ON DELETE RESTRICT` on `owners.auth_user_id` | Phase 1 | `OPEN QUESTION` |
| ADR-OQ-18 | Permitted operations per lifecycle state for Edge Function writes | Phases 2 to 6 | `OPEN QUESTION` |

Any other item the Owner has not confirmed is also `OPEN QUESTION` by default.
