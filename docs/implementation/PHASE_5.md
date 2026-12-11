# Phase 5: Guest Interactions

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#7-rsvp) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md)

## 1. Scope

- RSVP: `rsvp_responses`, `rsvp_history`.
- Guestbook: `guestbook_messages`.
- Notifications: `notifications`, Owner Dashboard only (AD-03).
- RSVP open, close, reopen by Owner. The switch is stored in `rsvp_settings` (section 4). It is placed in Phase 5, not Phase 1, as the phase brief requires.
- Guestbook moderation: approve, pin, hide, delete, restore Hidden.
- Atomic writes: RSVP update, history append and notification in one transaction.

Out of scope: Shared Memories (Phase 6), realtime delivery (not in this version).

## 2. Preconditions

- Phase 3 complete (Guests and request guard).
- Notification event types decided (ADR-OQ-10). Until then no RSVP notification can be built, and P5-07 and P5-08 stay blocked.
- Default value of `rsvp_settings.rsvp_open` and when its row is created: `OPEN QUESTION`.
- Guestbook Owner-delete state and restore target decided (ADR-OQ-07). These are blocking for the Guestbook portion.
- Pinning rules decided (ADR-OQ-08), or pinning is built only as a flag without limits and this is recorded as a gap.

## 3. Files and tables affected

- New: `rsvp_settings`, `rsvp_responses`, `rsvp_history`, `guestbook_messages`, `notifications`.
- Edge Functions: RSVP submit, RSVP open/close, Guestbook submit/edit/delete (Guest); moderation actions (Owner); notifications list and mark read (Owner).

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 5 outline
CREATE TABLE public.rsvp_settings (
  invitation_id  uuid PRIMARY KEY REFERENCES public.invitations (id),
  rsvp_open      boolean NOT NULL,  -- default and row creation: OPEN QUESTION, not chosen
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.rsvp_responses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id  uuid NOT NULL,
  guest_id       uuid NOT NULL,
  response       text NOT NULL CHECK (response IN ('attending', 'not_attending', 'maybe')),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rsvp_one_per_guest UNIQUE (invitation_id, guest_id),
  CONSTRAINT rsvp_scope_unique UNIQUE (invitation_id, id),
  CONSTRAINT rsvp_id_guest_unique UNIQUE (id, guest_id),
  CONSTRAINT rsvp_guest_fk FOREIGN KEY (invitation_id, guest_id)
    REFERENCES public.guests (invitation_id, id)
);

CREATE TABLE public.rsvp_history (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id      uuid NOT NULL,
  rsvp_response_id   uuid NOT NULL,
  guest_id           uuid NOT NULL,
  previous_response  text,
  new_response       text NOT NULL CHECK (new_response IN ('attending', 'not_attending', 'maybe')),
  changed_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rsvp_history_response_fk FOREIGN KEY (invitation_id, rsvp_response_id)
    REFERENCES public.rsvp_responses (invitation_id, id),
  CONSTRAINT rsvp_history_guest_fk FOREIGN KEY (rsvp_response_id, guest_id)
    REFERENCES public.rsvp_responses (id, guest_id)
);

CREATE TABLE public.guestbook_messages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id  uuid NOT NULL,
  guest_id       uuid NOT NULL,
  body           text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  status         text NOT NULL CHECK (status IN ('pending', 'approved', 'hidden', 'deleted')),
  is_pinned      boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT guestbook_guest_fk FOREIGN KEY (invitation_id, guest_id)
    REFERENCES public.guests (invitation_id, id)
);

CREATE UNIQUE INDEX uq_guestbook_active_guest
ON public.guestbook_messages (invitation_id, guest_id)
WHERE status <> 'deleted';

CREATE TABLE public.notifications (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id       uuid NOT NULL,
  invitation_id  uuid NOT NULL,
  type           text NOT NULL,
  payload        jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key     text NOT NULL UNIQUE,
  read_at        timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notifications_owner_fk FOREIGN KEY (invitation_id, owner_id)
    REFERENCES public.invitations (id, owner_id)
);
```

Notes:

- The RSVP `response` column stores the current answer. History is appended by the same transaction that updates it.
- `rsvp_history` is append-only: triggers reject `UPDATE` and `DELETE`. The trigger is `DRAFT` and is not yet written.
- RSVP writes need `rsvp_settings.rsvp_open = true` and an Invitation in `published`. The switch is separate from the lifecycle check. `CONFIRMED` (PRODUCT_SPEC 4 and 7).
- Whether the first response writes a history row (with `previous_response` NULL) is `OPEN QUESTION`. PRODUCT_SPEC section 7 says every change is recorded, and a first response is not clearly a change.
- `char_length` counts characters as PostgreSQL defines them, which is code points. How Vietnamese combining marks count toward the 500-character limit is not specified. `OPEN QUESTION`.
- `guestbook_messages` allows a `hidden` row to coexist with the partial index. Hidden messages block new ones, as the product rules require.
- Guest edit and delete are allowed only while `status = 'pending'`. This is enforced in the Edge Function and checked by a test. A database trigger may add defence in depth `DRAFT`.
- Owner delete is `OPEN QUESTION` for its target state (ADR-OQ-07). The table above allows `deleted`, but whether Owner delete uses it is not decided.

## 5. Atomicity and idempotency

- RSVP update, `rsvp_history` insert, and notification insert run in one transaction. `CONFIRMED` requirement (brief), mechanism `DRAFT`.
- Mechanism `DRAFT`: one database function performs the update, the history insert and the notification insert. The Edge Function calls it. Multi-statement transactions are not available through the client API. The function is not chosen as `SECURITY INVOKER` or `SECURITY DEFINER`. `DEFINER` needs a separate review (SECURITY_MODEL section 7.2).
- Same-value duplicate submissions `DRAFT`: the response update is conditional, `WHERE invitation_id = $1 AND guest_id = $2 AND response IS DISTINCT FROM $3`. A submission equal to the current response updates zero rows, so it writes no history and no notification (P5-25). Two concurrent changes are serialised by the row lock on the response.
- This comparison is **not** request-level idempotency. It compares values, not requests. An old request retried after a later change can differ from the current value, and the conditional update would then apply it as a new change, reverting the later answer. Example: request A sets `attending`; a later request sets `maybe`; request A is retried and sets `attending` again. The conditional update does not reject that retry (P5-30).
- Request-level idempotency `OPEN QUESTION`: the mechanism that identifies a retry of a specific earlier request, such as a client request ID or an equivalent. No table, column, key or function is chosen here. Until it is decided and implemented, end-to-end retry protection is `NOT IMPLEMENTED` and P5-30 is blocked.
- Notification `dedupe_key` `DRAFT`: derived from the history row ID of a real change, so one change yields at most one notification row inside the function. It does not protect against a retried request that creates a new change. That protection depends on the `OPEN QUESTION` above.
- RSVP changes are allowed only while RSVP is open and the Invitation is `published`. Keepsake and closed block writes. `CONFIRMED`
- Guest Guestbook writes (submit, edit, delete) are not allowed in keepsake. `CONFIRMED` (PRODUCT_SPEC 4 disables the Guestbook in keepsake).
- Guest Guestbook writes while `closed` are blocked. `DRAFT`. PRODUCT_SPEC 4 gives Guests only a closed-invitation notice, which implies no writes, but it does not say so directly.
- Owner moderation is not limited by the Guest rule. Keepsake gives the Owner full access (PRODUCT_SPEC 4). Whether Owner moderation is allowed while `closed` is `OPEN QUESTION`.

## 6. Guestbook state rules

| From | To | Actor | Rule |
|---|---|---|---|
| none | pending | Guest | Allowed only if no non-deleted message exists for this Guest |
| pending | pending (edit) | Guest | Allowed |
| pending | deleted | Guest | Allowed; row kept; Guest may post again later `CONFIRMED` |
| pending | approved | Owner | Allowed |
| approved | hidden | Owner | Allowed |
| hidden | approved or pending | Owner | Target `OPEN QUESTION` |
| approved | deleted | Owner | `OPEN QUESTION` |
| pending | hidden | Owner | Not in PRODUCT_SPEC 8. Not allowed until decided `OPEN QUESTION` |
| pending | deleted | Owner | `OPEN QUESTION` (PRODUCT_SPEC 8 diagram) |
| deleted | any | Owner | Restore applies to Hidden only `CONFIRMED`. Restoring a Deleted message is `OPEN QUESTION` (ADR-OQ-07) |
| approved | pending or edit | Guest | Not allowed `CONFIRMED` |
| any | rejected | any | Not allowed; no such state `CONFIRMED` |

Pinning: an Owner may pin several messages. Limits and pin eligibility are `OPEN QUESTION`.

## 7. Notifications

- Visible only on the Owner Dashboard. `CONFIRMED`
- No Realtime subscription. `CONFIRMED`
- Event types and triggers `OPEN QUESTION`. Examples such as "new RSVP" or "new Guestbook message" are `PROPOSED` and must be confirmed.
- Notifications are not created for Draft-only changes.
- `owner_id` on a notification is set on the server from `invitations.owner_id`, in the same transaction. The client never supplies it. `DRAFT`
- The RSVP notification is blocked until ADR-OQ-10 defines its event type. `OPEN QUESTION`

## 8. RLS and security considerations

- RLS enabled on all five tables, including `rsvp_settings`. `DRAFT`
- Guests cannot read `rsvp_settings`. The Guest sees the RSVP open state only as the Edge Function returns it. `DRAFT`
- Guests write only through Edge Functions, and only for their own Guest row and Invitation.
- Owners read notifications for their own owner ID only.
- Guestbook messages are returned to Guests only in permitted states. Approved messages are visible to permitted Guests. Pending messages are visible to the author and the Owner `DRAFT`.
- Hidden messages are not returned to Guests `DRAFT`.
- Guests cannot read `rsvp_history` or other Guests' RSVP responses unless the product requires it; this is `OPEN QUESTION`.

## 9. Test cases

| ID | Test | Expected |
|---|---|---|
| P5-01 | First RSVP from a Guest | One `rsvp_responses` row. Whether a history row is written for the first response is `OPEN QUESTION` |
| P5-02 | Change RSVP while `rsvp_open` is true and the Invitation is `published` | Response updated; one history row with previous and new values. **Blocked:** transaction function |
| P5-03 | Change RSVP after `rsvp_open` is set false, or while the Invitation is `closed` | Rejected. **Blocked:** Edge Function |
| P5-04 | Second RSVP row for same Guest | Rejected by UNIQUE. Schema-level |
| P5-05 | Update `rsvp_history` | Rejected by trigger. **Blocked:** trigger not yet written (`DRAFT`) |
| P5-06 | History row whose `guest_id` does not match the response | Rejected by composite FK. Schema-level |
| P5-07 | Injected failure after RSVP update, before notification | Whole transaction rolled back. **Blocked:** transaction function and ADR-OQ-10 |
| P5-08 | Same notification dedupe key submitted twice | One notification row. **Blocked:** transaction function and ADR-OQ-10 |
| P5-09 | Guestbook message of 501 characters | Rejected by CHECK. Schema-level |
| P5-10 | Guestbook message of 500 characters | Accepted by CHECK. Schema-level |
| P5-11 | Guest posts a second non-deleted message while the first is pending | Rejected by partial unique index. Schema-level |
| P5-12 | Guest deletes a pending message, then posts a new one | Old row kept as `deleted`; new row accepted. Index behaviour is schema-level; the delete step **blocked:** Edge Function |
| P5-13 | Guest posts while own message is hidden | Rejected by partial unique index. Schema-level |
| P5-14 | Guest edits an approved message | Rejected. **Blocked:** Edge Function |
| P5-15 | Guest deletes an approved message | Rejected. **Blocked:** Edge Function |
| P5-16 | Owner approves a pending message | Status `approved`. **Blocked:** Edge Function |
| P5-17 | Owner hides an approved message | Status `hidden`; still blocks a new post (P5-13). **Blocked:** Edge Function |
| P5-18 | Status value `rejected` inserted | Rejected by CHECK. Schema-level |
| P5-19 | Notification list requested by another Owner | Empty or refused. **Blocked:** Edge Function and RLS test |
| P5-20 | RSVP write during keepsake | Rejected. **Blocked:** Edge Function |
| P5-21 | Guest Guestbook write (submit, edit or delete) while the Invitation is `keepsake` | Rejected. Rule is `CONFIRMED` (PRODUCT_SPEC section 4: Guestbook disabled in keepsake). **Blocked:** Edge Function |
| P5-31 | Guest Guestbook write while the Invitation is `closed` | Rejected. **`DRAFT`:** the rule is not stated directly in PRODUCT_SPEC section 4. Not reported as a confirmed requirement or a passing test until the closed behaviour is explicitly decided. **Blocked:** Edge Function |
| P5-22 | Owner A moderates a message in Owner B's Invitation | Refused by ownership check. **Blocked:** Edge Function |
| P5-23 | Guest A edits or deletes Guest B's message | Refused. **Blocked:** Edge Function |
| P5-24 | History row referencing another Invitation's RSVP response | Rejected by composite FK `rsvp_history_response_fk`. Schema-level |
| P5-25 | RSVP resubmitted with the current value | No history row and no notification. **Blocked:** transaction function |
| P5-26 | Owner A opens or closes RSVP for Owner B's Invitation (`rsvp_settings`) | Refused. **Blocked:** Edge Function |
| P5-30 | Request A (`attending`) is retried after a later committed change to `maybe`, using the same request identity | The retry must not revert the response or create history or notification rows. **Blocked:** request-level idempotency mechanism is `OPEN QUESTION`, not decided or implemented. Not claimed as passing |
| P5-27 | Guest A reads RSVP history or another Guest's response | Refused, if visibility is decided as private. **Blocked:** Edge Function; visibility is `OPEN QUESTION` |
| P5-28 | Owner deletes a pending message | Target state not decided (ADR-OQ-07). Not testable until decided |
| P5-29 | Owner restores a Hidden message | Returns to the state decided by ADR-OQ-07 (`OPEN QUESTION`). Not testable until decided |

## 10. Acceptance criteria

- Schema-level tests (P5-04, P5-06, P5-09, P5-10, P5-11, P5-13, P5-18, P5-24) pass with results recorded, once run against a test database. This document does not run them.
- Tests marked blocked need an Edge Function, the transaction function, a trigger not yet written, or a decision. They are `NOT IMPLEMENTED` and are not claimed as passing.
- The RSVP update, history and notification are atomic (P5-07), once the transaction function exists and ADR-OQ-10 is decided.
- Same-value duplicates write nothing (P5-25), once the transaction function exists.
- Retry of an earlier request after a later change (P5-30) is blocked until request-level idempotency is decided and implemented. This document does not claim end-to-end retry protection.
- The partial unique index behaves as specified (P5-11, P5-12, P5-13).
- No `rejected` status exists (P5-18).
- Guestbook writes are refused in keepsake (P5-21). This is a `CONFIRMED` requirement, and P5-21 passes only when its Edge Function is built and tested.
- Guestbook writes while closed (P5-31) are `DRAFT`. This document does not report P5-31 as a confirmed requirement or a passing test until the closed behaviour is explicitly decided.

## 11. Rollback and recovery

- Test environment: drop the five Phase 5 tables in dependency order, dependents first:
  1. `rsvp_history`: references `rsvp_responses` (`rsvp_history_response_fk`, `rsvp_history_guest_fk`).
  2. `rsvp_responses`: references `guests` (Phase 3). Dropped after `rsvp_history`.
  3. `rsvp_settings`: references `invitations` (Phase 1). No Phase 5 table depends on it.
  4. `guestbook_messages`: references `guests` (Phase 3). No Phase 5 table depends on it.
  5. `notifications`: references `invitations` (Phase 1). No Phase 5 table depends on it.
- Also drop, in the test environment only, any Phase 5 functions and triggers that were created: the append-only trigger on `rsvp_history`, and the RSVP transaction function. Neither is defined in this document's SQL yet, and their names are not chosen.
- Phase 1 to 3 objects are not dropped by this rollback. Guests, invitations and owners remain.
- Production: forward fix only. Guestbook and RSVP data, including `rsvp_history` and `rsvp_settings`, are never deleted by a rollback.

## 12. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Notification duplicates on retry | Dedupe key for one change (P5-08). Retries of earlier requests are `OPEN QUESTION` (P5-30) |
| Owner delete state unclear | Decide ADR-OQ-07 first |
| Guest privacy of RSVP data | Decide visibility (`OPEN QUESTION`) |
| Partial index semantics confused with hidden status | Covered by P5-13 |
| Same-value duplicate creates history or notification | Conditional update (P5-25) |
| Old request retried after a later change reverts the response | Request-level idempotency `OPEN QUESTION`; P5-30 blocked |
| RSVP open default unknown | `OPEN QUESTION` (section 2); `rsvp_settings` |
| Guestbook writes allowed in keepsake by mistake | Rule in section 5 (`CONFIRMED`); P5-21 |
| Guestbook writes allowed in closed by mistake | Rule in section 5 is `DRAFT`; P5-31 is not a confirmed requirement |

Dependencies: Phase 3; decisions ADR-OQ-07, ADR-OQ-08, ADR-OQ-10, and the `rsvp_open` default. The `rsvp_settings` table is a new Phase 5 table, so the database document must list it.
