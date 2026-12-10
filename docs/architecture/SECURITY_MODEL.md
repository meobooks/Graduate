# GRADUATE: Security Model

**Status:** `DRAFT`. Items marked `CONFIRMED` are requirements from the product brief. Mechanisms are design proposals and are `NOT IMPLEMENTED` until verified in Phase 7.

Related: [DATABASE_ARCHITECTURE_V1.2.md](DATABASE_ARCHITECTURE_V1.2.md) · [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · [PHASE_7.md](../implementation/PHASE_7.md)

## 1. Principles

1. Authorization is enforced in two layers: Row Level Security in the database and explicit checks in Edge Functions. Neither replaces the other. `CONFIRMED`
2. The frontend is never a security boundary. `CONFIRMED`
3. Guests never query the database directly. `CONFIRMED`
4. Originals are private. Guests see only approved display derivatives. `CONFIRMED`
5. Secrets, passwords and raw tokens are never logged or stored in plain text. `CONFIRMED`

## 2. Actors and trust levels

| Actor | Identity source | Database access | Storage access |
|---|---|---|---|
| Owner | Supabase Auth | Through RLS, own data only `CONFIRMED` | Storage RLS, own Invitations `DRAFT` |
| Guest | Custom session token issued by an Edge Function `CONFIRMED` (AD-01) | None directly; Edge Functions only `CONFIRMED` | Signed, short-lived URLs for permitted derivatives `DRAFT` |
| Edge Function | Service role credentials held server-side | Full, so every call must check permissions explicitly `CONFIRMED` | Full, same constraint |
| Anonymous visitor | None | None | None `DRAFT` |

## 3. Owner authentication `CONFIRMED`

- Owners use Supabase Auth.
- An Owner can access only Invitations they own.
- Owner identity is checked on every privileged request, not only at login.

## 4. Guest authentication `CONFIRMED` (AD-01)

- Guests do not use Supabase Auth.
- Login goes through an Edge Function.
- The server issues a custom opaque session token.
- Only the token's hash is stored in `guest_sessions`. The raw token is returned once and never stored.
- Every request checks three things: the Guest, the Invitation, and the account status (`active`, `locked`, `deleted`).
- Cross-Invitation access is refused, even when the Guest and the requested resource are both valid on their own.

### 4.1 Token design `PROPOSED`

- Token: at least 256 bits from a cryptographically secure random source.
- Storage: SHA-256 of the token, or HMAC-SHA256 with a server-side secret. The choice is `PROPOSED`.
- Comparison: constant-time comparison of hashes.
- Session duration: `OPEN QUESTION` (1, 7 or 30 days).
- Session storage on the client (memory or HttpOnly Secure cookie): `OPEN QUESTION`.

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

## 6. Row Level Security

- RLS is enabled on every exposed table in the `public` schema, at creation time. `CONFIRMED` (Phase 1 rule), `DRAFT`
- Owners can access only rows belonging to their own Invitations. `CONFIRMED`
- Guests have no database role and therefore no RLS policy. `CONFIRMED`
- RLS is row-level. It cannot protect individual columns. Sensitive columns such as `status` and `published_version_id` are protected through column privileges, RPC functions, or Edge Function logic. `CONFIRMED` requirement, mechanism `DRAFT`
- `service_role` bypasses RLS. Edge Functions must check permissions in code. `CONFIRMED`
- Policies are not created on a table until they have been reviewed. `CONFIRMED` (Phase 1 rule)

Review checklist for policies `DRAFT`:

- `UPDATE` policies also need a `SELECT` policy, or the update will fail.
- Both `USING` and `WITH CHECK` are reviewed, so that a row cannot be moved into another owner's scope.
- Views exposed to clients use `security_invoker = true` where appropriate.

## 7. SECURITY DEFINER

- Use only when required. `CONFIRMED`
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
- Owner access is through Storage RLS. `CONFIRMED`
- Guests upload with a short-lived signed upload URL issued by an Edge Function. `CONFIRMED`
- Guests may read only permitted display derivatives. `CONFIRMED`
- Original files are not exposed without authorization. `CONFIRMED`
- Pending and Rejected Shared Memories are never publicly reachable. `CONFIRMED`

Signed URL lifetime `PROPOSED`: short (minutes). Exact value `OPEN QUESTION`.

### 8.2 Upload validation

File type and size checks are part of the upload design. Limits are `OPEN QUESTION`; nothing in this document sets them.

## 9. Service role key handling `CONFIRMED`

- The service role key is never exposed to clients.
- It is never committed to the repository.
- Edge Function code that uses it must carry an explicit permission check.

## 10. Threat model

| Threat | Mitigation | Verified in |
|---|---|---|
| Guest reads another Invitation's data | Session check of Guest, Invitation and status on every request; composite foreign keys | Phase 3, Phase 7 |
| Owner reads another Owner's Invitation | RLS on owner-scoped tables; explicit check in Edge Functions | Phase 1, Phase 7 |
| Guest reads Pending or Rejected Shared Memories | Guest queries exclude them; no public storage | Phase 6, Phase 7 |
| Guest downloads an original Album file | Originals private; signed URLs for derivatives only | Phase 4, Phase 7 |
| Guest changes `status` or `published_version_id` | Column-level protection or RPC; Edge Function checks | Phase 2, Phase 7 |
| Brute-force login | Rate limiting, lockout, generic errors | Phase 3, Phase 7 |
| Token theft from the database | Only hashes stored | Phase 3 |
| Account enumeration through login errors | Generic error responses | Phase 3 |
| Stale editor overwrites Draft | `draft_revision` check | Phase 2 |
| Duplicate notifications after retry | Idempotency key | Phase 5 |
| Leaked service role key | Never exposed; never committed | Phase 7 |
| Deleted media still served | Two-phase deletion; derivative access check | Phase 4, Phase 7 |

## 11. Audit checklist (summary)

The full audit is in [PHASE_7.md](../implementation/PHASE_7.md). Items:

- RLS enabled on all exposed tables.
- Policy review for USING and WITH CHECK.
- SECURITY DEFINER functions reviewed.
- Storage policies reviewed.
- Cross-Invitation tests passed.
- Privacy tests for Pending and Rejected content passed.
- Logs contain no secrets.

All items are `NOT IMPLEMENTED` until executed and recorded.

## 12. Open items

- Session duration and storage: `OPEN QUESTION`.
- Password change permissions: `OPEN QUESTION`.
- Lockout threshold: `OPEN QUESTION`.
- Signed URL lifetime: `OPEN QUESTION`.
- Upload validation limits: `OPEN QUESTION`.
