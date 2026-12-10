# Phase 5: Guest Interactions

**Status:** `PROPOSED`. `NOT IMPLEMENTED`.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#7-rsvp) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md)

## 1. Scope

- RSVP: `rsvp_responses`, `rsvp_history`.
- Guestbook: `guestbook_messages`.
- Notifications: `notifications`, Owner Dashboard only (AD-03).
- RSVP open, close, reopen by Owner.
- Guestbook moderation: approve, pin, hide, delete, restore Hidden.
- Atomic writes: RSVP update, history append and notification in one transaction.

Out of scope: Shared Memories (Phase 6), realtime delivery (not in this version).

## 2. Preconditions

- Phase 3 complete (Guests and request guard).
- Notification event types decided (ADR-OQ-10).
- Guestbook Owner-delete state and restore target decided (ADR-OQ-07). These are blocking for the Guestbook portion.
- Pinning rules decided (ADR-OQ-08), or pinning is built only as a flag without limits and this is recorded as a gap.

## 3. Files and tables affected

- New: `rsvp_responses`, `rsvp_history`, `guestbook_messages`, `notifications`.
- Edge Functions: RSVP submit, RSVP open/close, Guestbook submit/edit/delete (Guest); moderation actions (Owner); notifications list and mark read (Owner).

## 4. SQL design (DRAFT)

```sql
-- DRAFT: Phase 5 outline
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
- `rsvp_history` is append-only: triggers reject `UPDATE` and `DELETE`.
- `guestbook_messages` allows a `hidden` row to coexist with the partial index. Hidden messages block new ones, as the product rules require.
- Guest edit and delete are allowed only while `status = 'pending'`. This is enforced in the Edge Function and checked by a test. A database trigger may add defence in depth `DRAFT`.
- Owner delete is `OPEN QUESTION` for its target state (ADR-OQ-07). The table above allows `deleted`, but whether Owner delete uses it is not decided.

## 5. Atomicity and idempotency

- RSVP update, `rsvp_history` insert, and notification insert run in one transaction. `CONFIRMED` requirement (brief), mechanism `DRAFT`.
- Notification `dedupe_key` is derived from the event identity (for example the RSVP change ID or Guestbook message and action). A retry with the same key does nothing. `DRAFT`
- RSVP changes are allowed only while RSVP is open and the Invitation is `published`. Keepsake and closed block writes. `CONFIRMED`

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
| approved | pending or edit | Guest | Not allowed `CONFIRMED` |
| any | rejected | any | Not allowed; no such state `CONFIRMED` |

Pinning: an Owner may pin several messages. Limits and pin eligibility are `OPEN QUESTION`.

## 7. Notifications

- Visible only on the Owner Dashboard. `CONFIRMED`
- No Realtime subscription. `CONFIRMED`
- Event types and triggers `OPEN QUESTION`. Examples such as "new RSVP" or "new Guestbook message" are `PROPOSED` and must be confirmed.
- Notifications are not created for Draft-only changes.

## 8. RLS and security considerations

- RLS enabled on all four tables.
- Guests write only through Edge Functions, and only for their own Guest row and Invitation.
- Owners read notifications for their own owner ID only.
- Guestbook messages are returned to Guests only in permitted states. Approved messages are visible to permitted Guests. Pending messages are visible to the author and the Owner `DRAFT`.
- Hidden messages are not returned to Guests `DRAFT`.
- Guests cannot read `rsvp_history` or other Guests' RSVP responses unless the product requires it; this is `OPEN QUESTION`.

## 9. Test cases

| ID | Test | Expected |
|---|---|---|
| P5-01 | First RSVP from a Guest | One row in `rsvp_responses`; no history row beyond the first change rule `DRAFT` |
| P5-02 | Change RSVP while open | Response updated; one history row with previous and new values |
| P5-03 | Change RSVP after close | Rejected |
| P5-04 | Second RSVP row for same Guest | Rejected by UNIQUE |
| P5-05 | Update `rsvp_history` | Rejected by trigger |
| P5-06 | History row with a Guest that does not match the response | Rejected by composite FK |
| P5-07 | Injected failure after RSVP update, before notification | Whole transaction rolled back |
| P5-08 | Same notification dedupe key submitted twice | One notification row |
| P5-09 | Guestbook message of 501 characters | Rejected |
| P5-10 | Guestbook message of 500 characters | Accepted |
| P5-11 | Guest posts a second message while first is pending | Rejected by partial unique index |
| P5-12 | Guest deletes pending message, then posts a new one | Old row kept as `deleted`; new row accepted |
| P5-13 | Guest posts while own message is hidden | Rejected |
| P5-14 | Guest edits an approved message | Rejected |
| P5-15 | Guest deletes an approved message | Rejected |
| P5-16 | Owner approves a pending message | Status `approved` |
| P5-17 | Owner hides an approved message | Status `hidden`; still blocks new post |
| P5-18 | Status value `rejected` inserted | Rejected by CHECK |
| P5-19 | Notification list requested by another Owner | Empty or refused |
| P5-20 | RSVP write during keepsake | Rejected |
| P5-21 | Guestbook write while closed | Rejected |

## 10. Acceptance criteria

- All Phase 5 tests pass with results recorded.
- The RSVP update, history and notification are atomic (P5-07).
- The partial unique index behaves as specified (P5-11, P5-12, P5-13).
- No `rejected` status exists.

## 11. Rollback and recovery

- Test environment: drop the four tables.
- Production: forward fix only. Guestbook and RSVP data are never deleted by a rollback.

## 12. Risks and dependencies

| Risk | Mitigation |
|---|---|
| Notification duplicates on retry | Dedupe key (P5-08) |
| Owner delete state unclear | Decide ADR-OQ-07 first |
| Guest privacy of RSVP data | Decide visibility (`OPEN QUESTION`) |
| Partial index semantics confused with hidden status | Covered by P5-13 |

Dependencies: Phase 3; decisions ADR-OQ-07, ADR-OQ-08, ADR-OQ-10.
