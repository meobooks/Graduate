# Phase 3: Guest Identity and Sessions

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md)

## 1. Scope

- `guests` and `guest_sessions` tables.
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
| Session duration: 1, 7 or 30 days | `OPEN QUESTION` |
| Session storage: memory or HttpOnly Secure cookie | `OPEN QUESTION` |
| Who can change a password: Owner only, or Owner and Guest | `OPEN QUESTION` |
| Guest name reuse after deletion | `OPEN QUESTION` |
| Name normalization rules | `OPEN QUESTION` |

These are not decided here. The phase may proceed with the parts that do not depend on them, such as the table shape and the hash-only storage rule.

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

-- Variant A: deleted names cannot be reused (decision pending)
-- CREATE UNIQUE INDEX uq_guests_name ON public.guests (invitation_id, normalized_name);
-- Variant B: deleted names can be reused (decision pending)
CREATE UNIQUE INDEX uq_guests_active_name
  ON public.guests (invitation_id, normalized_name)
  WHERE status <> 'deleted';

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

- `normalized_name` is computed by a function whose rules are `OPEN QUESTION`.
- `expires_at` is NOT NULL, so the duration decision is required before the column can be final.

## 5. Login and session flow `DRAFT`

1. Edge Function receives the Invitation context and name and password.
2. Rate limit check runs first.
3. Look up the Guest by Invitation and normalized name.
4. Verify the password hash. A missing Guest still runs a hash verification against a dummy hash, so timing does not reveal existence. `PROPOSED`
5. If the Guest is `locked` or `deleted`, return the same generic error.
6. On success, generate a random token, store its hash and `expires_at`, return the raw token once.
7. Logout marks the session `revoked_at`.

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

## 7. RLS and security considerations

- RLS enabled on both tables. Guests have no database role. Owners do not query these tables directly; the admin Edge Function does, with explicit ownership checks.
- Raw passwords and tokens are never logged. `CONFIRMED`
- Login errors are generic. `CONFIRMED`
- Token stored as hash only. `CONFIRMED`
- Constant-time hash comparison. `PROPOSED`
- Argon2id parameters `OPEN QUESTION`, to be set after the runtime check.

## 8. Test cases

| ID | Test | Expected |
|---|---|---|
| P3-01 | Create a Guest for an Invitation | Row created with `active` status and a password hash, not plaintext |
| P3-02 | Duplicate normalized name in the same Invitation | Rejected by unique index |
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

P3-16 is a precondition check and must pass before any password is stored.

## 9. Acceptance criteria

- All tests pass with results recorded.
- No raw token or password is found in the database or in logs.
- Cross-Invitation requests are refused in every Guest-facing function.
- The three `OPEN QUESTION` items that affect the schema are decided by the Owner first.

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
