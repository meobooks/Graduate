# Phase 3: Guest Identity and Sessions

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md)

## 1. Scope

- `guests` and `guest_sessions` tables.
- Guest account model `CONFIRMED` (PRODUCT_SPEC 2.2): the Owner creates every Guest account, and there is no self-signup by email or phone. Each Guest belongs to exactly one Invitation. The same real person may hold separate Guest accounts in several Invitations, and those accounts share no session or data.
- Guest login and logout through Edge Functions (AD-01).
- Owner actions: create, update, reset password, lock, unlock, delete Guest, revoke sessions.
- Opaque session tokens, stored only as hashes.
- Password hashing with Argon2id, subject to compatibility verification.
- Rate limiting.
- Cross-Invitation isolation tests.

Out of scope: any Guest content, Album, RSVP, or Guestbook data.

## 2. Preconditions

- Phase 1 complete. Phase 2 is not required.
- Argon2id compatibility with the Deno Edge Runtime is verified. Until verified, the hashing choice is `PROPOSED` and no password may be stored.
- Owner has decided the `OPEN QUESTION` items below, or this phase cannot be finalized.

Blocking open questions:

| Question | Status |
|---|---|
| Session duration: 1, 7 or 30 days (ADR-OQ-02) | `OPEN QUESTION` |
| Session storage: memory or HttpOnly Secure cookie (ADR-OQ-03) | `OPEN QUESTION` |
| Who can change a password: Owner only, or Owner and Guest (ADR-OQ-04) | `OPEN QUESTION` |
| Guest name reuse after deletion (ADR-OQ-01) | `OPEN QUESTION` |
| Name normalization rules (ADR-OQ-06) | `OPEN QUESTION` |

No default is chosen for any of these in this document. A value that a design needs is a placeholder marked `OPEN QUESTION`.

Other open items that do not block the schema:

| Question | Status |
|---|---|
| Lockout threshold and rate-limit values (ADR-OQ-13) | `OPEN QUESTION`. Not chosen |
| Argon2id parameters | `OPEN QUESTION`, set after the runtime check |
| Argon2id compatibility with the Deno Edge Runtime | `PROPOSED`. No repository evidence exists, so it is not verified |
| Hash algorithm for session tokens, SHA-256 or HMAC-SHA256 (ADR-P06) | `PROPOSED` |

The phase may proceed with the parts that do not depend on these items, such as the table shape and the hash-only storage rule.

## 3. Files and tables affected

- `guests` (new).
- `guest_sessions` (new).
- Edge Functions: `guest-login`, `guest-logout`, `owner-guest-admin` (names `PROPOSED`).
- Shared helper: request guard that resolves Guest, Invitation and status.

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 3 outline
CREATE TABLE public.guests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id   uuid NOT NULL REFERENCES public.invitations (id),
  name            text NOT NULL,
  normalized_name text NOT NULL,
  password_hash   text NOT NULL,
  status          text NOT NULL CHECK (status IN ('active', 'locked', 'deleted')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT guests_scope_unique UNIQUE (invitation_id, id)
);

-- Name uniqueness index: NOT CHOSEN. Apply exactly one variant after ADR-OQ-01 is decided.
-- Variant A: deleted names are never reused
-- CREATE UNIQUE INDEX uq_guests_name
--   ON public.guests (invitation_id, normalized_name);
-- Variant B: deleted names may be reused
-- CREATE UNIQUE INDEX uq_guests_active_name
--   ON public.guests (invitation_id, normalized_name)
--   WHERE status <> 'deleted';

CREATE TABLE public.guest_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL,
  guest_id      uuid NOT NULL,
  token_hash    text NOT NULL UNIQUE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  CONSTRAINT guest_sessions_guest_fk FOREIGN KEY (invitation_id, guest_id)
    REFERENCES public.guests (invitation_id, id)
);

ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;
```

Notes:

- `normalized_name` is computed by a function whose rules are `OPEN QUESTION` (ADR-OQ-06).
- `expires_at` is NOT NULL. The value written to it depends on the duration decision (ADR-OQ-02). No duration is assumed in this document.

## 5. Login and session flow `DRAFT`

1. Edge Function receives the Invitation context and name and password.
2. Rate limit check runs first.
3. Look up the Guest by Invitation and normalized name.
4. Verify the password hash. A missing Guest still runs a hash verification against a dummy hash, so timing does not reveal existence. `PROPOSED`
5. If the Guest is `locked` or `deleted`, return the same generic error.
6. On success, generate a random token, store its hash and `expires_at`, return the raw token once.
7. Logout marks the session `revoked_at`.

The token hash algorithm is `PROPOSED` (ADR-P06). The lockout threshold after repeated failures is `OPEN QUESTION` (ADR-OQ-13).

Every subsequent request runs the request guard: token hash lookup, session not revoked and not expired, Guest `active`, Invitation status permits the feature, and the Guest's Invitation equals the requested Invitation.

## 6. Owner administration

| Action | Effect |
|---|---|
| Create Guest | Creates account with name and initial password, which the Owner supplies or the system generates `OPEN QUESTION` for generation |
| Update Guest | Changes name (subject to uniqueness) |
| Reset password | Replaces hash; revokes existing sessions `PROPOSED` |
| Lock / unlock | Changes status; `locked` blocks login and requests |
| Delete Guest | Sets status `deleted`; retains the row; revokes sessions `PROPOSED` |
| Revoke sessions | Sets `revoked_at` on all active sessions |

The Owner can act only on Guests of their own Invitations.

An Owner reset is the only password-change path defined in this phase. Whether a Guest may change their own password is `OPEN QUESTION` (ADR-OQ-04). It is not added here.

## 7. RLS and security considerations

- RLS enabled on both tables. Guests have no database role. Owners do not query these tables directly; the admin Edge Function does, with explicit ownership checks.
- Raw passwords and tokens are never logged. `CONFIRMED`
- Login errors are generic. `CONFIRMED`
- Token stored as hash only. `CONFIRMED`
- Constant-time hash comparison. `PROPOSED`
- Argon2id parameters `OPEN QUESTION`, to be set after the runtime check.
- No runtime-specific password-hashing implementation is verified. The repository contains no evidence of Deno Edge Runtime compatibility, so the Argon2id choice remains `PROPOSED` and P3-16 remains `NOT IMPLEMENTED`.
- Lockout threshold: `OPEN QUESTION` (ADR-OQ-13). Rate-limit values are not chosen.

## 8. Test cases

| ID | Test | Expected |
|---|---|---|
| P3-01 | Create a Guest for an Invitation | Row created with `active` status and a password hash, not plaintext |
| P3-02 | Duplicate normalized name in the same Invitation | Rejected by the selected unique index, scoped to one Invitation. **Blocked:** no index variant is chosen. It runs only after ADR-OQ-01 is decided, the chosen variant is implemented, and ADR-OQ-06 defines `normalized_name`. `NOT IMPLEMENTED` |
| P3-03 | Same name in a different Invitation | Allowed |
| P3-04 | Login with correct credentials | Session token returned once; `guest_sessions` stores hash only |
| P3-05 | Login with wrong password | Generic error; no session |
| P3-06 | Login with unknown name | Same generic error and similar response time |
| P3-07 | Repeated failures | Rate limit applies; lockout threshold per decision |
| P3-08 | Login to a locked Guest | Generic error |
| P3-09 | Request with a valid token for Invitation A but addressing Invitation B | Refused |
| P3-10 | Request after logout | Refused |
| P3-11 | Request after expiry | Refused |
| P3-12 | Request after the Guest is deleted | Refused |
| P3-13 | Owner resets a password | Old password fails; old sessions revoked |
| P3-14 | Owner attempts to manage another Owner's Guest | Refused |
| P3-15 | Logs for login flows | No password or token values present |
| P3-16 | Argon2id runs on the Deno Edge Runtime | Verified or recorded as not compatible; hashing choice updated accordingly |
| P3-17 | `guest_sessions` row with `guest_id` from another Invitation | Rejected by composite FK |
| P3-18 | The same real person holds Guest accounts in Invitations A and B. A session token from account A is used on Invitation B | Refused. The two accounts are separate rows with separate sessions and share no data |
| P3-19 | Inspect the `guests` table definition | No plaintext password column exists; only `password_hash` is stored |

P3-16 is a precondition check and must pass before any password is stored.

## 9. Acceptance criteria

- All tests pass with results recorded.
- No raw token or password is found in the database or in logs.
- Cross-Invitation requests are refused in every Guest-facing function.
- Guest name uniqueness is enforced per Invitation only. P3-02 counts as passed only after ADR-OQ-01 is decided, the selected unique index is implemented, and P3-02 is run and recorded. Until then, the acceptance criteria are not met for name uniqueness, and no index variant is treated as the default.
- The `OPEN QUESTION` items that affect the schema are decided by the Owner first: ADR-OQ-01 (deleted-name reuse), ADR-OQ-02 (session duration) and ADR-OQ-06 (normalization). ADR-OQ-03 (session storage) and ADR-OQ-04 (password change) are decided before client and password-change work.

## 10. Rollback and recovery

- Test environment: drop the two tables and the functions.
- Production: forward fix only. A mass session revocation is available as a recovery action `PROPOSED`.
- Lost passwords are recovered by Owner reset, never by revealing the old one.

## 11. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Argon2id not available or too slow on the Edge Runtime | Verify first (P3-16); choose a fallback only after Owner approval |
| Timing differences reveal names | Dummy hash verification on missing names |
| Session storage choice affects the client | Decide before client work |
| Name normalization affects uniqueness | Decide before creating the index |

Dependencies: Phase 1; the Edge Function runtime; the Owner's decisions on the `OPEN QUESTION` items.
