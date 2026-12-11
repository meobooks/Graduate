# GRADUATE: Security Model

**Status:** `DRAFT`. Items marked `CONFIRMED` are requirements from the product brief or Owner decisions. Mechanisms are design proposals and are `NOT IMPLEMENTED` until verified in Phase 7. Owner-confirmed decisions this document relies on: ADR-001, ADR-012, ADR-013.

Related: [DATABASE_ARCHITECTURE_V1.2.md](DATABASE_ARCHITECTURE_V1.2.md) · [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md) · [PHASE_0_1.md](../implementation/PHASE_0_1.md) · [PHASE_3.md](../implementation/PHASE_3.md) · [PHASE_6.md](../implementation/PHASE_6.md) · [PHASE_7.md](../implementation/PHASE_7.md)

## 1. Principles

1. Authorization is enforced in two layers: Row Level Security in the database and explicit checks in Edge Functions. Neither replaces the other. `CONFIRMED`
2. The frontend is never a security boundary. `CONFIRMED`
3. Guests never query the database directly. `CONFIRMED` (requirement). Guests have no database role, and every Guest request passes through an Edge Function (ADR-001, `CONFIRMED`).
   - **Data API reads in general.** ADR-012 point 3 permits reads with RLS through the Data API. SYSTEM_ARCHITECTURE section 5 applies this to Owner reads. The policies that implement Owner reads are `PROPOSED` (ADR-P07, ADR-P08). Nothing in ADR-012 extends this to Guests.
   - **Data API reads for Guests.** `OPEN QUESTION`. A Guest Data API read would be a direct database query, which conflicts with the wording of this principle. The Owner must decide whether this principle is kept, reworded, or withdrawn, and whether Guest reads go through Edge Functions only (ADR-012 consequences; SYSTEM_ARCHITECTURE sections 5 and 7). The Owner should also confirm whether ADR-001 already covers Guest reads, since ADR-012 lists them as open.
4. Originals are private. Guests see only approved display derivatives. `CONFIRMED`
5. Secrets, passwords and raw tokens are never logged or stored in plain text. `CONFIRMED`
6. Business writes from Owner and Guest go through Edge Functions. Binary upload uses a signed URL issued by an authorized Edge Function (ADR-012, ADR-013). `CONFIRMED`

### 1.1 Terms used in this document `DRAFT`

- **Authentication** verifies who the caller is: a verified Supabase Auth token for Owners, and a custom session token for Guests (sections 3 and 4).
- **Authorization** decides what a verified caller may do: ownership, Invitation scope and lifecycle state (sections 6 and 9). Edge Functions enforce it.
- **RLS** filters rows for a database role reading through the Data API. It does not apply to `service_role`, and it does not protect a Guest, who has no database role.
- **Database constraints** (foreign keys, CHECK, UNIQUE, triggers) protect data integrity. They are defense-in-depth and do not replace Edge Function checks (ADR-012).

## 2. Actors and trust levels

| Actor | Identity source | Database access | Storage access |
|---|---|---|---|
| Owner | Supabase Auth | Data API reads under RLS, own data only (ADR-012 point 3, `CONFIRMED`; policies `PROPOSED`, ADR-P07). Read-only in Phase 1 `DRAFT` | Storage access governed by Storage RLS, own Invitations (rule `CONFIRMED`, section 8.1; policy text `DRAFT`). Binary upload by signed URL from an Edge Function `CONFIRMED` (ADR-012 point 9). Direct Storage writes beyond signed URLs: `OPEN QUESTION` (section 8.1) |
| Guest | Custom session token issued by an Edge Function `CONFIRMED` (AD-01) | No database role (ADR-001, `CONFIRMED`). Every request through an Edge Function (ADR-001, `CONFIRMED`). Business writes through Edge Functions `CONFIRMED` (ADR-012). Data API reads for Guests: `OPEN QUESTION` (section 1, principle 3) | Signed, short-lived URLs for permitted derivatives `DRAFT`. Binary upload by signed URL `CONFIRMED` (ADR-012 point 9) |
| Edge Function | Service role credentials held server-side | Full, because it bypasses RLS, so every call must check permissions explicitly `CONFIRMED` | Full, same constraint |
| Anonymous visitor (anon key) | None | None: `anon` holds no table privilege `DRAFT` | None `DRAFT` |

## 3. Owner authentication `CONFIRMED`

- Owners use Supabase Auth.
- An Owner can access only Invitations they own.
- Owner identity is checked on every privileged request, not only at login.
- Supabase Auth token lifetime, refresh and revocation for Owners are not decided in any document. `OPEN QUESTION` (new; section 12).
- Owner login rate limiting and lockout are not defined. Section 5.2 covers Guests only. `OPEN QUESTION` (new; section 12).
- Each `owners` row links to exactly one Supabase Auth user through `owners.auth_user_id REFERENCES auth.users (id) ON DELETE RESTRICT`. `PROPOSED` (design only; not deployed). Deleting an auth user that still has an Owner profile is blocked. Account deletion behaviour is `OPEN QUESTION`.

### 3.1 Owner request flow `DRAFT`

1. The Owner signs in with Supabase Auth.
2. The Owner's access token is sent to the Edge Function with the request. The transport mechanism is not specified here.
3. The Edge Function verifies the JWT before it processes the request. The requirement is `CONFIRMED` (section 9, step 1). The verification method is not decided: `OPEN QUESTION` (new; section 12).
4. The verified identity is matched to `owners.auth_user_id`, and the request resolves to exactly one `owners` row (section 9, step 2). The `auth_user_id` link is `PROPOSED` (ADR-P10).
5. The Edge Function checks that the requested Invitation's `owner_id` equals that `owners` row (section 9, step 3). Only then does it check the Invitation's lifecycle state (section 9, step 4) and perform the operation (section 9, step 5).

## 4. Guest authentication `CONFIRMED` (AD-01)

- Guests do not use Supabase Auth.
- Login goes through an Edge Function.
- The server issues a custom opaque session token.
- Only the token's hash is stored in `guest_sessions`. The raw token is returned once and never stored.
- Every request checks three things: the Guest, the Invitation, and the account status (`active`, `locked`, `deleted`). `CONFIRMED`
- The request guard also checks that the session is not revoked and not expired, and that the Invitation status permits the feature (PHASE_3 section 5). `DRAFT`
- The server derives identity from the verified token. A `guest_id`, `invitation_id` or role sent by the client is never used as the identity source. The requested Invitation is only compared with the Guest's Invitation, and client-sent role values are ignored. `PROPOSED`, pending Owner confirmation.
- Cross-Invitation access is refused, even when the Guest and the requested resource are both valid on their own.

### 4.1 Token design `PROPOSED`

- Token: at least 256 bits from a cryptographically secure random source.
- Storage: SHA-256 of the token, or HMAC-SHA256 with a server-side secret. The choice is `PROPOSED`.
- Comparison: constant-time comparison of hashes.
- Session duration: `OPEN QUESTION` (1, 7 or 30 days).
- Session storage on the client (memory or HttpOnly Secure cookie): `OPEN QUESTION`.

### 4.2 Token lifecycle

| Stage | Design | Status |
|---|---|---|
| Generation | Server creates a random token of at least 256 bits and returns it once | `PROPOSED` (4.1) |
| Validation | Server hashes the presented token, looks up `guest_sessions.token_hash`, and compares in constant time | `PROPOSED` (ADR-P06) |
| Expiration | `expires_at` is NOT NULL. Its value depends on the duration decision | `OPEN QUESTION` (ADR-OQ-02) |
| Revocation by logout | Sets `revoked_at` | `DRAFT` (PHASE_3 section 5) |
| Revocation by Owner | Owner action "revoke sessions" sets `revoked_at` on active sessions | `DRAFT` (PHASE_3, Owner actions) |
| Revocation on password reset or Guest deletion | Revokes existing sessions | `PROPOSED` (PHASE_3) |
| Locked Guest | The request guard rejects a `locked` Guest. Whether locking also sets `revoked_at` is not decided | `OPEN QUESTION` (new; section 12) |
| Replay after logout or reset | Must be refused (P7-08, P7-09) | `NOT IMPLEMENTED` |

### 4.3 Secret management

- The service role key is held server-side only and is never committed. `CONFIRMED` (section 9).
- HMAC-SHA256 would require a server-side secret. Where it is stored, who can read it, how it is rotated, and whether rotation invalidates stored hashes are not decided. `OPEN QUESTION` (new; section 12). Until a choice is made, SHA-256 and HMAC-SHA256 both remain `PROPOSED` (ADR-P06).
- Credentials found exposed are rotated immediately, and the rotation is recorded without the secret. `PROPOSED` (PHASE_7).

## 5. Password handling

### 5.1 Password hashing

- Argon2id is the proposed algorithm. `PROPOSED`
- Compatibility with the Deno Edge Runtime must be verified before implementation. Until verified, the choice is not final. `CONFIRMED` requirement, verification `NOT IMPLEMENTED`
- Failed verification must not reveal whether an account exists. `CONFIRMED`
- Passwords and tokens are never written to logs. `CONFIRMED`
- Who may change a password (Owner only, or Owner and Guest): `OPEN QUESTION`.

### 5.2 Rate limiting `CONFIRMED` requirement, mechanism `PROPOSED`

- Login attempts are rate-limited per Invitation and per name, and per client address where available.
- Repeated failures move the account to `locked` after a threshold. The threshold is `OPEN QUESTION`.
- Error responses for login are generic, for example "invalid name or password". `CONFIRMED`
- Rate-limit counters, their storage and their reset rules are not decided. `OPEN QUESTION` (new; section 12).

## 6. Row Level Security, privileges and exposure

### 6.1 Four separate authorization configurations

RLS policies, SQL table privileges, Data API exposure and `service_role` are separate. Each must be checked on its own. A policy does not grant access by itself, and a `GRANT` does not limit which rows are visible.

| Configuration | Controls | Set by | Checked in |
|---|---|---|---|
| RLS policies | Which rows a role may see or change | `CREATE POLICY` | [PHASE_0_1.md](../implementation/PHASE_0_1.md) P1-13 to P1-22 |
| Table privileges | Which operations a role may attempt | `GRANT` / `REVOKE` | PHASE_0_1.md P0-07, P1-14, P1-18 to P1-20 |
| Data API exposure | Which schemas and tables the HTTP API serves | Project API settings | PHASE_0_1.md P0-08, P1-33 |
| `service_role` | Bypasses RLS | Key held server-side | PHASE_0_1.md P1-31, P1-32 |

#### 6.1.1 Phase 1 table privilege model `PROPOSED`

| Role | Privilege on `owners` and `invitations` | Basis |
|---|---|---|
| `PUBLIC` | None. Any grant to `PUBLIC` applies to every role, so it must be revoked explicitly | `REVOKE ALL ... FROM PUBLIC` `DRAFT` |
| `anon` | None | `REVOKE ALL ... FROM anon` `DRAFT` |
| `authenticated` | `SELECT` only, granted explicitly | `GRANT SELECT ... TO authenticated` `DRAFT` |
| Client write (`INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`) for any client role | None | Writes go through Edge Functions `CONFIRMED` (Phase 1 rule) |

- `PUBLIC` and `anon` are different. `anon` is a Supabase role that the anon key maps to, and `PUBLIC` is a pseudo-role that every role inherits. Revoking `anon` does not remove a grant made to `PUBLIC`, so both must be revoked and both must be checked.
- A `GRANT` gives privilege, and a policy limits rows. A missing `GRANT` denies access even when a policy exists.
- The privilege state is checked from the ACL in Phase 0 (P0-07) and after the migration in P1-14.

### 6.2 Phase 1 Owner read model `PROPOSED`

This read model is `PROPOSED`. It is not a decision the Owner has approved, and it must be reviewed before any policy is created.

- RLS is enabled on every exposed table in the `public` schema at creation time. `CONFIRMED` (Phase 1 rule), `DRAFT`
- `PUBLIC` holds no table privilege on `owners` or `invitations`.
- `anon` holds no table privilege on `owners` or `invitations`.
- `authenticated` holds `SELECT` only, on `owners` and `invitations`.
- An Owner can `SELECT` their own `owners` row where `auth_user_id = (SELECT auth.uid())`.
- An Owner can `SELECT` only Invitations whose `owner_id` is their own profile ID.
- No client `INSERT`, `UPDATE` or `DELETE` in Phase 1. Writes go through Edge Functions.
- No broad `FOR ALL` policy.
- Policies are not created on a table until they have been reviewed. `CONFIRMED` (Phase 1 rule). The policy text is in [PHASE_0_1.md](../implementation/PHASE_0_1.md#171-owner-read-policies-proposed).

### 6.3 Guests

- Guests have no database role and therefore no RLS policy. `CONFIRMED`
- Guest requests carry only the anon key to reach Edge Functions. Under the Phase 1 privilege model (`PROPOSED`, section 6.1.1), neither `PUBLIC` nor `anon` has a table privilege, so a Guest cannot read tables directly. Whether this changes for Guest reads is the `OPEN QUESTION` in section 1, principle 3. `DRAFT`

### 6.4 Rules for future policies `DRAFT`

- Any `UPDATE` policy also needs a `SELECT` policy that covers the same rows, or the update will fail.
- Both `USING` and `WITH CHECK` are reviewed, so that a row cannot be moved into another owner's scope.
- Any future client write also needs the matching `GRANT`. A policy without the grant does nothing, and a grant without a policy is a review finding.
- Views exposed to clients use `security_invoker = true` where appropriate.

### 6.5 Sensitive columns `CONFIRMED` requirement, mechanism `DRAFT`

- RLS is row-level. It cannot protect individual columns.
- Sensitive columns such as `status`, `published_version_id`, `draft_revision` and `reviewed_by_owner_id` are protected through column privileges, RPC functions, or Edge Function logic.

## 7. Internal schema and SECURITY DEFINER

### 7.1 Internal schema name `DRAFT`

- The internal schema for trigger and check functions is `private`. It is used consistently across the documentation.
- `app_private` is not used. Do not introduce it in one document without renaming it everywhere.
- The `private` schema is not exposed through the Data API, and `anon` and `authenticated` hold no privilege on it.

### 7.2 SECURITY DEFINER `CONFIRMED` rules

- Not used in Phase 1. Phase 1 trigger functions are `SECURITY INVOKER`.
- Use only when a concrete requirement is documented. `CONFIRMED`
- Each use requires a separate security review before it is added. `DRAFT`
- Pin the `search_path`. `CONFIRMED`
- Restrict `EXECUTE` privileges. `CONFIRMED`
- Each use is listed in the Phase 7 audit.

## 8. Storage

### 8.1 Buckets `PROPOSED`

| Bucket | Content |
|---|---|
| `graduate-media` | Album originals and display derivatives |
| `shared-memories` | Shared Memories submissions |
| `invitation-assets` | Invitation images and audio |

Rules:

- No public buckets. `CONFIRMED`
- Every path is scoped by Invitation ID. `CONFIRMED`
- Owner Storage access is governed by Storage RLS, limited to own Invitations. `CONFIRMED` for the rule; policy text `DRAFT`.
- Owners may also upload binaries with a short-lived signed upload URL issued by an authorized Edge Function (ADR-012 point 9). `CONFIRMED`
- Whether Owners may also write directly through Storage RLS, beyond signed URLs, is `OPEN QUESTION` (new; section 12). The confirmed sources state that Owner access goes through Storage RLS, but not which operations it covers.
- Guests upload with a short-lived signed upload URL issued by an Edge Function. `CONFIRMED`
- Guests may read only permitted display derivatives. `CONFIRMED`
- Original files are not exposed without authorization. `CONFIRMED`
- Pending and Rejected Shared Memories are never publicly reachable. `CONFIRMED`
- Shared Memories: issuing a signed upload URL does not prove that the upload completed (ADR-013 point 9). `CONFIRMED`
- Shared Memories: the uploaded object must be verified before the media is treated as ready (ADR-013 point 10). `CONFIRMED`
- Shared Memories verification: the trigger, the component that performs it, and how the result is recorded are `OPEN QUESTION` (ADR-013 consequences; SYSTEM_ARCHITECTURE section 4.8). This document adds no status field, column or table for it.
- Shared Memories moderation (Pending, Approved, Rejected) is separate from media readiness (ADR-013 consequences). `CONFIRMED`

Signed URL lifetime `PROPOSED`: short (minutes). Exact value `OPEN QUESTION`.

### 8.2 Upload validation

File type and size checks are part of the upload design. Limits are `OPEN QUESTION`; nothing in this document sets them.

## 9. Edge Functions and `service_role` `CONFIRMED`

Supabase `service_role` bypasses RLS. Any Edge Function that uses it is trusted with every row, so it must do its own authorization. RLS does not protect a request that reaches the database through `service_role`.

Every such Edge Function must:

1. Authenticate the caller before any data access. Owners present a verified Supabase Auth token. Guests present their custom session token.
2. Resolve the caller to exactly one `owners` row, or one `guests` row.
3. Verify ownership of the target. For Owners, `invitations.owner_id` must equal the resolved Owner's ID. For Guests, the Guest's `invitation_id` must equal the requested Invitation.
4. Verify that the Invitation's lifecycle state permits the requested operation. The permitted-operation matrix beyond Phase 1 is `OPEN QUESTION`.
5. Only then read or write, using the narrowest query possible.

Additional rules:

- The service role key is never exposed to clients. `CONFIRMED`
- It is never committed to the repository. `CONFIRMED`
- An Edge Function that skips any step above is a security defect, even if RLS would have refused the same request from a client.

### 9.1 Owner and Guest authorization boundary (Phase 4 and 5) `DRAFT`

These are required security properties. The mechanisms are not implemented. The referenced tests are blocked (`NOT IMPLEMENTED`).

- **Owner actions** are authorized against the authenticated Owner's own Invitation. The Edge Function resolves the verified Supabase Auth token to one `owners` row, then checks that the target Invitation's `owner_id` equals that row. The check applies to Album, media and Guestbook moderation actions (P4-20, P5-22).
- **Guest actions** are authorized against the Guest identified by the verified session token, not by a `guest_id` supplied in the request. A client-supplied `guest_id` that does not match the session is refused. Progress updates (P4-21) and Guestbook edits and deletes (P5-23) are checked this way.
- **Server-side checks apply to `service_role`.** Edge Functions use `service_role`, which bypasses RLS. Owner and Guest ownership and scope must therefore be checked explicitly in every Edge Function, as section 9 requires. RLS does not protect a request that goes through `service_role`.
- **Scope of these tests.** P4-21 covers progress updates only. It does not verify that a Guest can read another Guest's progress. Read isolation for Guest data is covered separately (for example P5-27, whose visibility rule is an OPEN QUESTION).

## 10. Threat model

| Threat | Mitigation | Verified in |
|---|---|---|
| Guest reads another Invitation's data | Session check of Guest, Invitation and status on every request; composite foreign keys | Phase 3, Phase 7 |
| Owner reads another Owner's Invitation | RLS on owner-scoped tables; explicit check in Edge Functions | Phase 1 (P1-15, P1-17), Phase 7 |
| Edge Function ownership bypass through `service_role` | Explicit ownership and lifecycle checks, section 9 | Phase 1 (P1-31, P1-32), Phase 7 |
| Anonymous client reads Owner data | `PUBLIC` and `anon` hold no table privilege; RLS denies by default | Phase 1 (P1-14) |
| Authenticated client writes Owner data directly | No write grant and no write policy in Phase 1 | Phase 1 (P1-18 to P1-20) |
| Default privileges expose new tables | Privilege review at baseline; explicit `REVOKE` | Phase 0 (P0-07), Phase 1 |
| Data API exposes internal schema | Exposed-schema list restricted to `public`; `private` and `auth` excluded | Phase 0 (P0-08), Phase 1 (P1-33) |
| Draft closed directly, skipping the lifecycle | Primary control: `private.guard_invitation_status()` as a `BEFORE UPDATE` trigger. Secondary control: CHECK constraint on `closed_from_status` | Phase 1 (P1-16) |
| Guest reads Pending or Rejected Shared Memories | Guest queries exclude them; no public storage | Phase 6, Phase 7 |
| Guest reads Shared Memories in keepsake, or obtains a signed URL for them | Server-side keepsake check before any content or signed URL is issued (PHASE_6 section 8.1). Not a UI-only control | Required by Phase 6 (P6-15, P6-20), Phase 7 (P7-26). Blocked, not verified |
| Guest downloads an original Album file | Originals private; signed URLs for derivatives only | Phase 4, Phase 7 |
| Owner A uploads, reorders, deletes or otherwise manages Owner B's Album or media | Owner resolved from verified token; the Edge Function checks that the target Invitation's `owner_id` is the Owner, before any `service_role` read or write (section 9.1) | Required by Phase 4 (P4-20). Blocked, not verified |
| Owner A moderates Guestbook messages in Owner B's Invitation | Same Owner-to-Invitation check on every moderation action (section 9.1) | Required by Phase 5 (P5-22). Blocked, not verified |
| Guest A updates Album progress for Guest B in the same Invitation | Progress written only for the `guest_id` of the verified session; a client-supplied `guest_id` is not trusted (section 9.1) | Required by Phase 4 (P4-21). Blocked, not verified. Tests updates only, not read isolation |
| Guest A edits or deletes Guest B's Guestbook message | Edit and delete act only on a message whose `guest_id` matches the verified session, and only while the message is pending (section 9.1) | Required by Phase 5 (P5-23). Blocked, not verified |
| Guest changes `status` or `published_version_id` | Column-level protection or RPC; Edge Function checks | Phase 2, Phase 7 |
| Brute-force login | Rate limiting, lockout, generic errors | Phase 3, Phase 7 |
| Token theft from the database | Only hashes stored | Phase 3 |
| Client-supplied `guest_id`, `invitation_id` or role used as identity | Identity derived from the verified token; client values are only compared or ignored (section 4) | Phase 3 (P3-09). Role rule `PROPOSED`, not yet tested |
| Locked Guest keeps using an existing session | Request guard rejects `locked` status (section 4) | Gap: P3-08 tests login only. No test found for requests on an existing session |
| Owner token reused after sign-out or password change | Not defined in any document | Gap. `OPEN QUESTION` (section 12) |
| Account enumeration through login errors | Generic error responses | Phase 3 |
| Stale editor overwrites Draft | `draft_revision` check | Phase 2 |
| Duplicate notifications after retry | Idempotency key | Phase 5 |
| Leaked service role key | Never exposed; never committed | Phase 7 |
| Deleted media still served | Two-phase deletion; derivative access check | Phase 4, Phase 7 |

## 11. Audit checklist (summary)

The full audit is in [PHASE_7.md](../implementation/PHASE_7.md). Items:

- RLS enabled on all exposed tables.
- Privileges on every exposed table reviewed for `anon` and `authenticated`.
- Data API exposed-schema list checked.
- Policy review for USING and WITH CHECK.
- SECURITY DEFINER functions reviewed.
- Storage policies reviewed.
- Cross-Invitation tests passed.
- Owner-to-Invitation checks present in every Owner Edge Function for Album, media and Guestbook moderation, including `service_role` paths (P4-20, P5-22).
- Guest-to-session checks present for progress updates and Guestbook edit and delete (P4-21, P5-23).
- Guest read isolation tested separately from write isolation (P5-27, visibility `OPEN QUESTION`).
- Privacy tests for Pending and Rejected content passed.
- Logs contain no secrets.

All items are `NOT IMPLEMENTED` until executed and recorded.

## 12. Open items

- Session duration and storage: `OPEN QUESTION`.
- Password change permissions: `OPEN QUESTION`.
- Lockout threshold: `OPEN QUESTION`.
- Signed URL lifetime: `OPEN QUESTION`.
- Upload validation limits: `OPEN QUESTION`.
- Account deletion behaviour for Owners, given `ON DELETE RESTRICT`: `OPEN QUESTION`.
- Permitted-operation matrix per lifecycle state for Edge Function writes: `OPEN QUESTION`.
- Whether Guest reads stay Edge-Function-only or may use RLS Data API access, given principle 3 (ADR-012). ADR-001 also states that every Guest request passes through an Edge Function: `OPEN QUESTION`.
- Owner Supabase Auth session lifetime, refresh and revocation: `OPEN QUESTION` (new).
- Owner login rate limiting, lockout and enumeration behaviour: `OPEN QUESTION` (new).
- HMAC-SHA256 secret storage, rotation, and effect of rotation on stored hashes: `OPEN QUESTION` (new).
- Whether locking a Guest also revokes existing sessions: `OPEN QUESTION` (new).
- Whether Owners may write directly through Storage RLS, beyond signed-URL uploads (ADR-012 confirms the signed-URL route only): `OPEN QUESTION` (new).
- Rate-limit counter storage and reset rules: `OPEN QUESTION` (new).
- Shared Memories verification: trigger, performing component, and how results are recorded (ADR-013): `OPEN QUESTION`.
- Owner JWT verification method in the Edge Function: `OPEN QUESTION` (new).
