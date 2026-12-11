# Phase 7: Security, Storage and Final Verification

**Status:** `PROPOSED`. `NOT IMPLEMENTED`. This phase verifies the earlier phases; it cannot be marked complete until those phases have recorded test results.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [PHASE_0_1.md](PHASE_0_1.md)

## 1. Scope

- RLS audit across all 18 tables in the database document.
- Shared Memories keepsake and staging checks (Phase 6).
- Storage policy audit for the three buckets.
- Edge Function authorization audit.
- Owner isolation tests.
- Guest isolation tests.
- Cross-Invitation attack tests.
- Pending and rejected content privacy.
- Original file privacy.
- Keepsake and Closed behaviour.
- Backup and recovery.
- Migration verification.
- Acceptance checklist.

## 2. Preconditions

- Phases 1 to 6 complete, with test records.
- Test environment with representative data for at least two Owners and at least two Invitations per Owner.
- Security checklist from [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) reviewed.

## 3. Files and tables affected

No new tables. Audit covers every table in the database document, which lists 18 tables after the Phase 5 and Phase 6 feature-switch tables were added. Those two tables are `rsvp_settings` and `shared_memory_settings`. Output is a report, and any fixes are made as their own migration after review.

## 4. Audit plan

### 4.1 RLS audit

- Every table in `public` that is exposed has RLS enabled. Expected: all 18 tables in the database document.
- Every policy reviewed for `USING` and `WITH CHECK`.
- Every `UPDATE` policy has a matching `SELECT` policy.
- Protected columns (`status`, `published_version_id`, `draft_revision`, `reviewed_by_owner_id`, `deletion_status`) cannot be changed by clients directly.
- `service_role` usage in Edge Functions reviewed for explicit checks.

### 4.2 Storage audit

- No public bucket among `graduate-media`, `shared-memories`, `invitation-assets`.
- Storage RLS for Owners limited to their Invitations' paths.
- No Guest policy grants access to originals.
- Pending and Rejected paths unreachable by Guests.
- Guest uploads use short-lived signed upload URLs, issued only after server-side authorization (Phase 6, section 6). `PROPOSED`.
- No signed URL for Shared Memories is issued in keepsake (Phase 6, section 8.1).
- No public bucket is used for private Guest submissions. Object paths are scoped by Invitation ID.

### 4.3 Edge Function audit

- Every function resolves the caller (Owner or Guest) before data access.
- Every Guest function checks Guest, Invitation and status.
- Every Owner function checks Invitation ownership.
- Before any `service_role` use, every Edge Function validates the caller, the Guest and Invitation relationship, lifecycle status, feature flags (`rsvp_open`, `memories_submission_open`), MIME type, content, size, count and ownership. SECURITY_MODEL section 9 is the reference.
- RLS does not protect requests that use `service_role`. Edge Function authorization is not relied on RLS alone.
- No response contains tokens, password hashes, or other Guests' private data.

### 4.4 SECURITY DEFINER audit

- List all definer functions. Each has a pinned `search_path` and restricted `EXECUTE`.

## 5. Test cases

| ID | Test | Expected |
|---|---|---|
| P7-01 | Anonymous client reads each of the 18 tables | No rows, or permission denied |
| P7-02 | Owner A reads Owner B's invitations | No rows |
| P7-03 | Owner A updates Owner B's Guest | Refused |
| P7-04 | Owner A attempts to set `published_version_id` directly | Refused |
| P7-05 | Owner A attempts to change `status` directly without the transition function | Refused |
| P7-06 | Guest of Invitation A requests Invitation B's content | Refused |
| P7-07 | Guest of Invitation A requests Album media from Invitation B | Refused |
| P7-08 | Guest token replayed after logout | Refused |
| P7-09 | Guest token replayed after password reset | Refused (sessions revoked) |
| P7-10 | Guest of Invitation A writes RSVP with Invitation B's ID | Refused |
| P7-11 | Guest reads Pending Shared Memories of another Guest | Refused |
| P7-12 | Guest reads Rejected Shared Memories of another Guest | Refused |
| P7-13 | Guest requests an original Album file by path | Refused |
| P7-14 | Guest requests a Storage path scoped to another Invitation | Refused |
| P7-15 | Signed upload URL used for a different path | Refused |
| P7-16 | Signed URL after expiry | Refused |
| P7-17 | Keepsake: Guest can log in, view public Album, cannot RSVP, Guestbook, Countdown or upload | As specified |
| P7-18 | Closed: notice shown; no data deleted; URL unchanged | As specified |
| P7-19 | Reopen from closed returns to the stored state | As specified |
| P7-20 | Responses and logs contain no password, token or hash | Verified by inspection and log scan |
| P7-21 | Every SECURITY DEFINER function has a pinned search path | Verified from `pg_proc` |
| P7-22 | Restore of an old version leaves Album, RSVP, Guestbook, Shared Memories, sessions and Notifications unchanged | Row-level comparison |
| P7-23 | Backup restore into a test project reproduces schema and RLS flags | Diff is empty |
| P7-24 | Migration history matches the reviewed migration files | No drift |
| P7-25 | Rate limit and lockout behave per decision | As specified |
| P7-26 | Keepsake: Shared Memories content, including previously approved submissions, is not returned to a Guest, and no signed URL is issued (Phase 6 P6-15, P6-20) | Refused server-side. Owner access unchanged. **Blocked:** Edge Function |
| P7-27 | Two-phase deletion retry across Album media (P4-18, P4-23) and Shared Memories media (P6-17) | Each ends `completed` after retry; no record without its Storage file. **Blocked:** Edge Function |
| P7-28 | Owner and Guest write isolation across Phases 4 and 5 (P4-20, P4-21, P5-22, P5-23) | Refused. **Blocked:** Edge Function |
| P7-29 | Storage object left by a failed Shared Memories upload, with no `shared_memory_media` row | Detected by the cleanup process. **Blocked:** retention and cleanup rules are `OPEN QUESTION` |

## 6. Backup and recovery tests

- Point-in-time or scheduled backup availability on the target plan is recorded. `OPEN QUESTION` (plan not supplied).
- A restore is rehearsed in a separate test project, never in production.
- Storage restore rehearsed separately from database restore, and the two-phase deletion state checked after restore.
- Recovery time and recovery point objectives: `OPEN QUESTION`.

## 7. Migration verification

- Migration files reviewed against the phase documents.
- Each applied migration recorded in migration history.
- A diff of the live schema against the reviewed definition shows no unexplained differences.

## 8. Acceptance checklist

| Item | Status |
|---|---|
| RLS enabled on all 18 tables | `NOT IMPLEMENTED` |
| Storage buckets private, policies reviewed | `NOT IMPLEMENTED` |
| All Edge Functions check permissions explicitly | `NOT IMPLEMENTED` |
| Cross-Invitation tests P7-02 to P7-14 pass | `NOT IMPLEMENTED` |
| Pending and rejected privacy tests pass | `NOT IMPLEMENTED` |
| Original file privacy tests pass | `NOT IMPLEMENTED` |
| Keepsake and Closed tests pass | `NOT IMPLEMENTED` |
| SECURITY DEFINER audit recorded | `NOT IMPLEMENTED` |
| Backup and restore rehearsed | `NOT IMPLEMENTED` |
| Migration history verified | `NOT IMPLEMENTED` |
| All `OPEN QUESTION` items affecting security decided by the Owner | `NOT IMPLEMENTED` |

## 9. Rollback and recovery

- Fixes found in this phase are new forward migrations after review. `PROPOSED`
- Credentials that are exposed are rotated immediately and the rotation is recorded without the secret. `PROPOSED`
- Storage or database restores are rehearsed first in a test project. Production restores require Owner approval.

## 10. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Missed policy on a newly added table | Table inventory checked against the 18-table list in the database document |
| Shared Memories served in keepsake | Server-side check; P6-15, P6-20, P7-26 |
| Edge Function skips an ownership check | Code review with the checklist in section 4.3 |
| Service role misuse | Explicit checks; audit of all service-role call sites |
| Backup plan unknown | Recorded as `OPEN QUESTION` |

Dependencies: all of Phases 1 to 6; a test environment with representative data.
