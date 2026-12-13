# GRADUATE

GRADUATE is a website for graduation invitations ("thiệp mời tốt nghiệp"). The product is designed for one Owner to manage multiple Invitations and for each invited Guest to access the relevant Invitation using credentials created by the Owner.

> **Important status rule:** Product requirements and architecture documents describe the intended product. They do not prove that a feature exists in the application. The implementation status below is based on the code in this repository and the linked test/deployment evidence.

## Status legend

The documentation uses the status labels defined in [CONTEXT.md](CONTEXT.md#status-legend): `CONFIRMED`, `PROPOSED`, `OPEN QUESTION`, `DRAFT`, `IMPLEMENTED`, `VERIFIED`, and `NOT IMPLEMENTED`.

- `CONFIRMED` describes a product or architecture decision approved by the Owner. It does not mean the decision has been implemented.
- `IMPLEMENTED` means code or configuration exists. It does not, by itself, mean a feature is connected to a real backend or ready for production use.
- `VERIFIED` means the stated behaviour has supporting test or environment evidence. The evidence scope must be read with the status; automated mock tests do not verify a production backend.
- `DRAFT` and `PROPOSED` describe designs, not deployed functionality.
- `OPEN QUESTION` identifies a decision that remains with the Owner.
- `NOT IMPLEMENTED` means the relevant application or backend functionality has not been built in this repository.

## Current implementation status

The table below describes the repository at commit `c4577ec27923d7eb6b8b640c91809138fb02e3bc` on `main` (11 December 2026).

| Area | Status | What exists / what is not included |
|---|---|---|
| Frontend foundation | `IMPLEMENTED` | Vite, React, TypeScript, routing, lazy-loaded Owner and Guest areas, shared components, design tokens, mock Invitation data, not-found and route-error screens. |
| Owner Dashboard | `IMPLEMENTED` (basic shell) | Dashboard route and a mock Invitation count. Owner authentication, real metrics, notifications and the full management experience are not implemented. |
| My Invitations | `IMPLEMENTED` (mock data) | A list of sample Invitations and status labels. Creating, editing, publishing, sharing and managing real Invitations are not implemented. |
| Invitation detail | `IMPLEMENTED` (read-only shell) | Overview information and tabs for overview, content and guests. The content and guest tabs are placeholders, not an Editor or Guest manager. |
| Guest invitation redesign (prototype) | `IMPLEMENTED` (mock data only) | Open-the-card cover, Hero with photo frame, event date/time/calendar/venue, schedule, Album preview, RSVP preview (nothing is sent), combined Guestbook and Shared Memories flip-book (Guestbook send is disabled), contact card, decorative effects. Many of these are `PROPOSED` additions, see [PRODUCT_SPEC.md, section 16](docs/product/PRODUCT_SPEC.md#16-proposed-additions-from-the-guest-and-owner-design-review). Unit tests cover the calendar helpers; the new UI has not been run in a browser or in CI. |
| Owner content editor (prototype) | `IMPLEMENTED` (preview only) | `/owner/invitations/:id/edit` shows the proposed form sections. Fields are not saved, uploads, Save and Publish are disabled. |
| Invitation Editor | `NOT IMPLEMENTED` | Autosave, Draft editing, Live Preview, Desktop/Mobile Preview, Publish and Publish Changes are not implemented. |
| Version History and Restore | `NOT IMPLEMENTED` | The immutable snapshot and restore rules are confirmed in the product specification, but there is no frontend or backend implementation. |
| Guest Invitation page | `IMPLEMENTED` (basic shell, mock data) | Displays sample Invitation information and Countdown. The complete invitation journey, access control and real published content are not implemented. |
| Guest Login | `IMPLEMENTED` (disabled UI only) | A login screen exists, but the fields are disabled because authentication and sessions do not exist. It must not be treated as working login. |
| Countdown | `VERIFIED` by automated tests | Timezone-aware date calculation, event-day celebration and post-event state have unit/component tests. This is not evidence of a production data connection. |
| Graduate Album / Memory Journey | `NOT IMPLEMENTED` | Coverflow, media upload/playback, per-Guest progress and Owner Album management are not implemented. |
| RSVP | `NOT IMPLEMENTED` | Guest responses, change history and Owner RSVP management are not implemented. |
| Guestbook | `NOT IMPLEMENTED` | Guest messages and Owner moderation are not implemented. |
| Shared Memories | `IMPLEMENTED` (frontend prototype, mock only) | The Guest page has sample Approved items, file selection, local previews, reordering, removal, consent UI, simulated submission and withdrawal. The mock API stores only the file count; it does not upload file content. No real Storage, Edge Function, authentication or Owner moderation is connected. Vitest and Playwright cover simulated frontend flows. See [PHASE_6.md, section 11.1](docs/implementation/PHASE_6.md#111-guest-ui-prototype-mock-data-only). |
| A Little Message and Invitation QR code | `NOT IMPLEMENTED` | These are confirmed product requirements, not current features. |
| Owner authentication and Guest sessions | `NOT IMPLEMENTED` | There is no Supabase Auth integration, Guest session implementation or route protection in this repository. |
| Database schema and migrations | `IMPLEMENTED` (Phase 1 only) | [supabase/migrations/20261213120000_phase1_core_foundation.sql](supabase/migrations/20261213120000_phase1_core_foundation.sql) was applied on 13 December 2026 to the Supabase project `GRADUATE`: tables `owners` and `invitations` (empty), owner-scoped `SELECT` policies, no client writes. Structure checked by catalogue queries only; the P1 test cases have not been run, so it is not `VERIFIED`. Tables for Phases 2 to 7 do not exist. |
| Supabase connection and Edge Functions | `NOT IMPLEMENTED` | No Supabase client configuration or Edge Function implementation is present in this repository. A Supabase project was reported by the Owner, but its current state is not verified here. |
| CI workflow | `VERIFIED` | CI run [#26](https://github.com/meobooks/Graduate/actions/runs/48782024302) passed on commit `c4577ec`, including format check, lint, typecheck, unit tests, build and Playwright E2E. |
| Automatic GitHub Pages deployment | `VERIFIED` | Deploy preview run [#8](https://github.com/meobooks/Graduate/actions/runs/48782183981), triggered by `workflow_run`, completed successfully for the same commit `c4577ec` after CI #26 succeeded. Manual deploy run [#9](https://github.com/meobooks/Graduate/actions/runs/48782279827) also succeeded. Public URL reachability has not been independently confirmed by this repository audit. |

**Backend and production-data limitation:** There is no working application backend connected in this repository. Do not enter real Guest passwords, personal information or other sensitive data into the preview. The architecture, database and security documents describe intended designs and remain subject to their stated `DRAFT`, `PROPOSED` and `OPEN QUESTION` statuses.

## Project overview

### Intended product model

The following describes confirmed product requirements, not a claim that these features are already implemented.

- **Owner:** manages multiple Invitations, Guests, content, Graduate Album, Shared Memories, RSVP, Guestbook and Owner-only Notifications.
- **Guest:** accesses one Invitation through an account created by the Owner. Guests cannot self-register by email or phone.
- **Guest-facing experience:** one shared, mobile-first template in the Dreamy Kawaii Japanese Graduation style. Invitations differ by content, images and data, not by independently customized templates.

Full requirements: [docs/product/PRODUCT_SPEC.md](docs/product/PRODUCT_SPEC.md).

### Confirmed product capabilities (implementation varies)

- Invitation lifecycle: `draft`, `published`, `keepsake`, `closed`.
- Separate Draft content and immutable publish snapshots; restoring an older version creates a new version.
- Owner-created Guest accounts and custom Guest sessions handled by Edge Functions.
- Graduate Album with three-media coverflow, video playback rules, per-Guest progress and non-destructive editing.
- RSVP with change history; Guestbook with moderation; Shared Memories with consent and approval.
- A Little Message using Owner-provided audio and Guest-initiated playback only.
- Countdown in the event timezone and a per-Invitation QR code.

These are requirements and design commitments. Check **Current implementation status** above before assuming a capability is available.

## Product boundaries

The following are confirmed product boundaries:

- No Guest self-registration by email or phone.
- No template library, drag-and-drop page builder or per-Invitation UI customization.
- No automatic expiry or deletion of Invitations.
- No Realtime notifications in this version; notifications appear only on the Owner Dashboard.
- No copyrighted anime characters in the UI or assets.

Open product and architecture decisions are recorded in [ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md).

## Design direction

- **Owner Dashboard:** Soft Kawaii, using white, soft white, warm cream, baby pink, blush pink, dusty rose and mocha/deep brown text.
- **Guest experience:** Dreamy Kawaii Japanese Graduation, mobile-first, with Japanese scenery, cherry blossoms and restrained scrapbook details.
- Lavender is not a primary brand colour.
- One shared Guest-facing template is used for all Invitations.

The palette direction is confirmed by ADR-010. Exact token values, typefaces and component styling remain `OPEN QUESTION` (ADR-OQ-12); current values in `src/shared/styles/tokens.css` are proposed implementation values.

## Architecture overview

**Target architecture — `DRAFT`, not connected in this repository.**

```mermaid
flowchart LR
    Owner[Owner browser] -->|Supabase Auth JWT| API[Supabase API / RLS]
    Guest[Guest browser] -->|custom session; business writes| EF[Edge Functions]
    Guest -.->|read path OPEN QUESTION| API
    EF -->|privileged operations with explicit checks| DB[(PostgreSQL)]
    API --> DB
    EF --> ST[(Private Storage buckets)]
    Owner --> ST
    Guest -->|signed URLs, display derivatives only| ST
```

Details: [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md), [docs/architecture/SECURITY_MODEL.md](docs/architecture/SECURITY_MODEL.md) and [docs/architecture/DATABASE_ARCHITECTURE_V1.2.md](docs/architecture/DATABASE_ARCHITECTURE_V1.2.md). These documents are designs; they do not establish that Supabase, database objects, Storage policies or Edge Functions have been deployed.

## Development

Requires Node.js 24 (see `.nvmrc`).

| Command | Purpose |
|---|---|
| `npm ci` | Install the exact dependency versions from the lockfile |
| `npm run dev` | Start the Vite development server |
| `npm run format:check` | Check formatting with Prettier |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run Vitest unit/component tests |
| `npm run build` | Build the application and create `dist/404.html` for the GitHub Pages SPA fallback |
| `npm run preview` | Serve the production build using the repository's GitHub Pages-style preview server |
| `npm run test:e2e` | Run Playwright E2E tests (build first and install Chromium with `npx playwright install chromium`) |

For a GitHub Pages project site, set `VITE_BASE_PATH=/Graduate/` for the build and preview. The CI workflow sets this environment variable. The E2E suite checks the primary routes at phone width and checks Shared Memories at 390 px and 1280 px.

## Repository structure

```text
src/app/        routing and top-level pages
src/owner/      Owner Dashboard shell and Invitation pages
src/guest/      Guest pages and Guest layout
src/features/   countdown, invitations (mock data), memories (mock API)
src/shared/     shared components, design tokens, utilities
e2e/            Playwright tests
scripts/        build, Pages preview and CI helpers
.github/        GitHub Actions workflows
```

## GitHub Actions and preview deployment

- `.github/workflows/ci.yml` runs on pushes to `main` and pull requests.
- `.github/workflows/deploy-preview.yml` supports manual dispatch and listens for completion of the `CI` workflow on `main`.
- The automatic deploy job proceeds only when the corresponding CI run succeeds and belongs to this repository's `main` branch.
- The deploy workflow checks out the SHA from the triggering CI run, builds the site with `VITE_BASE_PATH=/Graduate/`, uploads the Pages artifact and deploys it.
- Evidence for the current audited commit is linked in the implementation status table above. A successful Actions deployment confirms the workflow run; it does not replace a separate visual and device-level website QA pass.

Preview URL: [https://meobooks.github.io/Graduate/](https://meobooks.github.io/Graduate/).

## Documentation index

| Document | Purpose | Status |
|---|---|---|
| [CONTEXT.md](CONTEXT.md) | Rules for AI agents and developers | Confirmed working rules |
| [docs/product/PRODUCT_SPEC.md](docs/product/PRODUCT_SPEC.md) | Product requirements, lifecycle and feature rules | Confirmed requirements; open items marked |
| [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md) | Logical components and flows | `DRAFT` |
| [docs/architecture/DATABASE_ARCHITECTURE_V1.2.md](docs/architecture/DATABASE_ARCHITECTURE_V1.2.md) | 18-table data model | `DRAFT` |
| [docs/architecture/SECURITY_MODEL.md](docs/architecture/SECURITY_MODEL.md) | Authentication, RLS, Storage and threat model | `DRAFT` |
| [docs/migrations/MIGRATION_PLAN_V1.0.md](docs/migrations/MIGRATION_PLAN_V1.0.md) | Eight-phase migration plan | `PROPOSED` |
| [docs/implementation/PHASE_0_1.md](docs/implementation/PHASE_0_1.md) | Preflight audit and core foundation | `PROPOSED` |
| [docs/implementation/PHASE_2.md](docs/implementation/PHASE_2.md) | Invitation and Version History | `PROPOSED` |
| [docs/implementation/PHASE_3.md](docs/implementation/PHASE_3.md) | Guest identity and sessions | `PROPOSED` |
| [docs/implementation/PHASE_4.md](docs/implementation/PHASE_4.md) | Graduate Album | `PROPOSED` |
| [docs/implementation/PHASE_5.md](docs/implementation/PHASE_5.md) | RSVP, Guestbook and Notifications | `PROPOSED` |
| [docs/implementation/PHASE_6.md](docs/implementation/PHASE_6.md) | Shared Memories | `PROPOSED` (Guest UI prototype exists; full phase not implemented) |
| [docs/implementation/PHASE_7.md](docs/implementation/PHASE_7.md) | Security audit and final verification | `PROPOSED` |
| [docs/decisions/ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md) | Decision log and open questions | Confirmed decisions and unresolved questions |

## Migration phases

The migration plan is `PROPOSED`; no application migrations are present in this repository and no production migration is authorized by this README.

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

Details: [MIGRATION_PLAN_V1.0.md](docs/migrations/MIGRATION_PLAN_V1.0.md). Migrations must be reviewed before any execution; see [CONTEXT.md](CONTEXT.md).

## Security principles

The following are confirmed requirements for the target system, not evidence that the controls are already deployed:

1. Row Level Security is required as a defence-in-depth layer. Edge Functions must also check permissions explicitly because `service_role` bypasses RLS.
2. Guest authentication uses the confirmed custom-session model through Edge Functions (ADR-001), and all client-originated business writes go through Edge Functions (ADR-012). Whether Guest reads must remain Edge-Function-only or may use RLS-protected Data API reads remains `OPEN QUESTION` (ADR-012).
3. Guest session tokens are opaque and stored only as hashes.
4. Storage buckets are private. Originals are never exposed to Guests; only approved display derivatives are available to permitted Guests.
5. Pending and Rejected Shared Memories are not public.
6. Secrets, tokens, passwords and personal data must not be stored in this repository.

Full target security model: [docs/architecture/SECURITY_MODEL.md](docs/architecture/SECURITY_MODEL.md).

## How to contribute

1. Read [CONTEXT.md](CONTEXT.md) before changing anything.
2. Classify each new statement using the status legend. Do not present a design as an implementation.
3. Do not move an item from `PROPOSED` or `OPEN QUESTION` to `CONFIRMED` without a recorded Owner decision in [ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md).
4. Keep documents consistent. If a change affects a product rule, architecture decision, database design or phase plan, update the relevant documents together.
5. Use relative links and check that they resolve.
6. Report files changed, reasons and tests run. If tests were not run, say so.
