# GRADUATE

GRADUATE is a website for graduation invitations ("thiệp mời tốt nghiệp"). An Owner creates one or more Invitations, adds Guests who receive their own login credentials, and shares a graduation page containing a photo album, RSVP, a guestbook, shared memories and a countdown.

> **Status legend.** Every statement in this documentation set carries one of the states defined in [CONTEXT.md](CONTEXT.md#status-legend): `CONFIRMED`, `PROPOSED`, `OPEN QUESTION`, `DRAFT`, `IMPLEMENTED`, `VERIFIED`, `NOT IMPLEMENTED`.

## Current implementation status

| Area | Status | Evidence |
|---|---|---|
| Frontend foundation (tooling, tokens, placeholder routes, mock data) | `IMPLEMENTED` | `src/`; [CI run](https://github.com/meobooks/Graduate/actions/runs/48717648545) on commit `9ce191e`, which passed every step (`npm ci`, format, lint, typecheck, unit tests, build, Playwright E2E). Later commits change only documentation |
| Countdown component | `VERIFIED` by automated tests | `src/features/countdown/`; same CI run |
| Guest Shared Memories page | `PROTOTYPE`, mock data only | `src/features/memories/`; see PHASE_6 section 11.1. Not verified in CI |
| Other Owner Dashboard and Guest UI features, including RSVP and Guestbook | `NOT IMPLEMENTED` | No RSVP or Guestbook code exists in this repository |
| Database schema and migrations | `NOT IMPLEMENTED` | No migration files exist. Schema is `DRAFT` only |
| Supabase project | Exists, not connected | Reported by the Owner on 2026-12-11; not checked from this repository |
| Edge Functions | `NOT IMPLEMENTED` | No function code exists |
| Deployment | `NOT IMPLEMENTED` | The build supports GitHub Pages; nothing is deployed |

There is no working backend. The documents describe requirements and designs.

## Development

Requires Node.js 24 (see `.nvmrc`).

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Development server |
| `npm run lint`, `npm run typecheck`, `npm test` | Checks |
| `npm run format` | Apply formatting |
| `npm run build` then `npm run preview` | Production build, served like GitHub Pages |
| `npm run test:e2e` | Browser tests at 390 px (build first; needs `npx playwright install chromium`) |

For a GitHub Pages project site, set `VITE_BASE_PATH=/Graduate/` for both the build and the preview.

```text
src/app/        routing and top-level pages
src/owner/      Owner Dashboard
src/guest/      Guest pages
src/features/   countdown, invitations (mock data)
src/shared/     components, design tokens, utilities
e2e/            Playwright tests
scripts/        build and CI helpers
```

## Project overview

- **Owner**: manages Invitations, Guests, content, Album, Shared Memories, RSVP, Guestbook and Notifications for their own Invitations.
- **Guest**: accesses one Invitation through an account created by its Owner. Guests cannot self-register.
- **Guest-facing experience**: one shared, mobile-first template (Dreamy Kawaii Japanese Graduation). Invitations differ by content, images and data only.

Full requirements: [docs/product/PRODUCT_SPEC.md](docs/product/PRODUCT_SPEC.md).

## Core features

- Invitation lifecycle: `draft`, `published`, `keepsake`, `closed`.
- Immutable publish snapshots with version history and restore (restore creates a new Version).
- Guest accounts with custom sessions handled by Edge Functions.
- Graduate Album: 3-media coverflow, video playback rules, per-Guest progress, non-destructive editing.
- RSVP with change history; Guestbook with moderation; Shared Memories with consent and approval.
- A Little Message (owner-provided audio, Guest-initiated playback only).
- Countdown in the event timezone; per-Invitation QR code.

## Product boundaries

Explicitly out of scope, per the confirmed product requirements:

- Guest self-registration by email or phone.
- A template library, a drag-and-drop page builder, or per-Invitation UI customization.
- Automatic expiry or deletion of Invitations.
- Realtime notifications (notifications appear only on the Owner Dashboard).
- Copyrighted anime characters in any UI or asset.

Items still undecided (upload limits, Guest name reuse, session duration, session storage, password-change permissions) are listed in [ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md#open-questions).

## Architecture overview

```mermaid
flowchart LR
    Owner[Owner browser] -->|Supabase Auth JWT| API[Supabase API / RLS]
    Guest[Guest browser] -->|custom session token| EF[Edge Functions]
    EF -->|service role, explicit checks| DB[(PostgreSQL)]
    API --> DB
    EF --> ST[(Private Storage buckets)]
    Owner --> ST
    Guest -->|signed URLs, display derivatives only| ST
```

Details: [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md). The stack shown is the one named in the design brief; no part of it is verified as deployed.

## Documentation index

| Document | Purpose | Status |
|---|---|---|
| [CONTEXT.md](CONTEXT.md) | Rules for AI agents and developers | CONFIRMED rules |
| [docs/product/PRODUCT_SPEC.md](docs/product/PRODUCT_SPEC.md) | Product requirements, lifecycle, feature rules | CONFIRMED requirements, open items marked |
| [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md) | Logical components and flows | DRAFT |
| [docs/architecture/DATABASE_ARCHITECTURE_V1.2.md](docs/architecture/DATABASE_ARCHITECTURE_V1.2.md) | 18-table data model | DRAFT |
| [docs/architecture/SECURITY_MODEL.md](docs/architecture/SECURITY_MODEL.md) | Auth, RLS, storage, threat model | DRAFT |
| [docs/migrations/MIGRATION_PLAN_V1.0.md](docs/migrations/MIGRATION_PLAN_V1.0.md) | Eight-phase migration plan | PROPOSED |
| [docs/implementation/PHASE_0_1.md](docs/implementation/PHASE_0_1.md) | Preflight audit; core foundation | PROPOSED |
| [docs/implementation/PHASE_2.md](docs/implementation/PHASE_2.md) | Invitation and version history | PROPOSED |
| [docs/implementation/PHASE_3.md](docs/implementation/PHASE_3.md) | Guest identity and sessions | PROPOSED |
| [docs/implementation/PHASE_4.md](docs/implementation/PHASE_4.md) | Graduate Album | PROPOSED |
| [docs/implementation/PHASE_5.md](docs/implementation/PHASE_5.md) | RSVP, Guestbook, Notifications | PROPOSED |
| [docs/implementation/PHASE_6.md](docs/implementation/PHASE_6.md) | Shared Memories | PROPOSED |
| [docs/implementation/PHASE_7.md](docs/implementation/PHASE_7.md) | Security audit and final verification | PROPOSED |
| [docs/decisions/ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md) | Decision log and open questions | CONFIRMED log, open items listed |

## Migration phases

| Phase | Name | Tables / scope |
|---|---|---|
| 0 | Preflight and Baseline | Read-only audit, no schema change |
| 1 | Core Foundation | `owners`, `invitations` |
| 2 | Invitation and Version History | `invitation_assets`, `invitation_versions`, `invitation_version_assets`, composite FK for `published_version_id` |
| 3 | Guest Identity and Sessions | `guests`, `guest_sessions` |
| 4 | Graduate Album | `graduate_albums`, `graduate_media`, `guest_album_progress` |
| 5 | Guest Interactions | `rsvp_responses`, `rsvp_history`, `guestbook_messages`, `notifications`, `rsvp_settings` |
| 6 | Shared Memories | `shared_memory_submissions`, `shared_memory_media`, `shared_memory_settings` |
| 7 | Security, Storage and Final Verification | RLS, Storage policies, Edge Function authorization, cross-Invitation and privacy tests |

Details: [MIGRATION_PLAN_V1.0.md](docs/migrations/MIGRATION_PLAN_V1.0.md). No migration may run until it has been reviewed.

## Security principles

1. Row Level Security is a required layer, not the only authorization layer. Edge Functions check permissions explicitly, because `service_role` bypasses RLS.
2. Guests never access the database directly. Guest data flows through Edge Functions.
3. Guest session tokens are opaque and stored only as hashes.
4. Storage buckets are private. Originals are never exposed to Guests; only approved display derivatives are.
5. Pending and Rejected Shared Memories are never public.
6. No secrets, tokens, passwords or personal data are stored in this repository.

Full model: [docs/architecture/SECURITY_MODEL.md](docs/architecture/SECURITY_MODEL.md).

## How to contribute

1. Read [CONTEXT.md](CONTEXT.md) before changing anything.
2. Classify every new statement with a status from the legend. Do not present a design as an implementation.
3. Do not move an item from `PROPOSED` or `OPEN QUESTION` to `CONFIRMED` without a recorded Owner decision in [ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md).
4. Keep documents consistent. If you change a table, update the database document, the affected phase document, and the decision log together.
5. Use relative links and check that they resolve.
6. Record which files changed, why, and which tests were run.
