# GRADUATE: Migration Plan V1.0

**Status:** `PROPOSED`. The plan has not been reviewed or approved, and no migration has been run (`NOT IMPLEMENTED`). Per the brief, no migration runs during the creation of this documentation.

Related: [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) · [implementation phase documents](../implementation/)

## Phase table

| Phase | Name | Tables / scope | Depends on | Detail |
|---|---|---|---|---|
| 0 | Preflight and Baseline | Read-only audit of schema, policies, indexes, functions, triggers, Storage and migration history | none | [PHASE_0_1.md](../implementation/PHASE_0_1.md) |
| 1 | Core Foundation | `owners`, `invitations` | Phase 0 | [PHASE_0_1.md](../implementation/PHASE_0_1.md) |
| 2 | Invitation and Version History | `invitation_assets`, `invitation_versions`, `invitation_version_assets`; composite FK for `published_version_id` | Phase 1 | [PHASE_2.md](../implementation/PHASE_2.md) |
| 3 | Guest Identity and Sessions | `guests`, `guest_sessions` | Phase 1 | [PHASE_3.md](../implementation/PHASE_3.md) |
| 4 | Graduate Album | `graduate_albums`, `graduate_media`, `guest_album_progress` | Phases 2, 3 | [PHASE_4.md](../implementation/PHASE_4.md) |
| 5 | Guest Interactions | `rsvp_responses`, `rsvp_history`, `guestbook_messages`, `notifications`, `rsvp_settings` | Phase 3 | [PHASE_5.md](../implementation/PHASE_5.md) |
| 6 | Shared Memories | `shared_memory_submissions`, `shared_memory_media`, `shared_memory_settings` | Phases 2, 3 | [PHASE_6.md](../implementation/PHASE_6.md) |
| 7 | Security, Storage and Final Verification | RLS, Storage policies, Edge Function authorization, cross-Invitation and privacy tests, recovery tests | Phases 1–6 | [PHASE_7.md](../implementation/PHASE_7.md) |

Phase 2 and Phase 3 both depend on Phase 1 and can be built in either order after it. The table above lists Phase 2 first because the published-version key is needed by the Album and Shared Memories work.

The 18 tables in the database document are all covered: Phase 1 (2), Phase 2 (3), Phase 3 (2), Phase 4 (3), Phase 5 (5, including the `rsvp_settings` switch), Phase 6 (3, including the `shared_memory_settings` switch). That totals 18.

## Required fields for every phase

Each phase document contains these sections, as the brief requires:

1. Scope
2. Preconditions
3. Files and tables affected
4. SQL design or migration outline
5. Constraints and indexes
6. RLS and security considerations
7. Test cases
8. Acceptance criteria
9. Rollback and recovery strategy
10. Risks and dependencies

## Global rules

- Phase 0 is read-only. `CONFIRMED` (from the brief)
- Phase 1 enables RLS when a table is created and creates no policies until they are reviewed. `CONFIRMED` (from the brief)
- A migration is not run until it has been reviewed. `CONFIRMED` (from [CONTEXT.md](../../CONTEXT.md))
- No destructive SQL against production. `CONFIRMED` (from [CONTEXT.md](../../CONTEXT.md))
- Rollback scripts for an empty test environment only, not production. `CONFIRMED` (from the brief)
- For production, fixes are made by a new forward migration. `PROPOSED`
- Every migration is recorded in Supabase migration history, and the migration history is checked in Phase 0. `PROPOSED`

## Dependency order

```mermaid
flowchart LR
    P0[Phase 0 audit] --> P1[Phase 1 owners and invitations]
    P1 --> P2[Phase 2 versions and assets]
    P1 --> P3[Phase 3 guests and sessions]
    P2 --> P4[Phase 4 Album]
    P3 --> P4
    P3 --> P5[Phase 5 interactions]
    P2 --> P6[Phase 6 Shared Memories]
    P3 --> P6
    P4 --> P7[Phase 7 security and verification]
    P5 --> P7
    P6 --> P7
```

## Blocking items

These must be resolved before the phase that depends on them:

| Item | Needed for | Status |
|---|---|---|
| Upload limits | Phases 4, 6 | `OPEN QUESTION` |
| Guest name reuse after deletion | Phase 3 | `OPEN QUESTION` |
| Session duration and storage | Phase 3 | `OPEN QUESTION` |
| Password change permissions | Phase 3 | `OPEN QUESTION` |
| Argon2id compatibility with Deno Edge Runtime | Phase 3 | `PROPOSED` verification |
| Guestbook Owner delete state and restore target | Phase 5 | `OPEN QUESTION` |

## Recovery approach

- Phase 0 produces a baseline snapshot of the schema and policies, so that later drift can be detected. `PROPOSED`
- Each phase has a rollback section that applies to an empty test environment only.
- Storage deletion is two-phase (see the database document), so a database rollback cannot leave orphaned files unnoticed.

## Not in this plan

- Executing any migration.
- Choosing upload limits.
- Resolving open product questions.
