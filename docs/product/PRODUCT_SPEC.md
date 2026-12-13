# GRADUATE: Product Specification

**Status of this document:** Requirements below are recorded as `CONFIRMED` where they come from the Owner's product brief. Each item marked `OPEN QUESTION` is undecided. Implementation status is tracked in the [README](../../README.md#current-implementation-status).

Related: [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md) · [SYSTEM_ARCHITECTURE.md](../architecture/SYSTEM_ARCHITECTURE.md) · [README.md](../../README.md)

## 1. Product summary

GRADUATE is a website for graduation invitations. An Owner builds an Invitation, shares it with Guests, and collects RSVPs, guestbook messages and shared photos or videos. `CONFIRMED`

## 2. User models

### 2.1 Owner `CONFIRMED`

An Owner:

- manages many Invitations;
- creates and manages Guests;
- manages Invitation content, the Graduate Album, Shared Memories;
- manages RSVP, Guestbook and Notifications;
- can manage only data belonging to their own Invitations.

### 2.2 Guest `CONFIRMED`

- Guests cannot register by email or phone.
- The Owner creates the Guest account and assigns a login name and password.
- Each Guest belongs to exactly one Invitation.
- The same real person may appear in several Invitations as separate, independent Guest accounts.

## 3. Templates and visual design

| Rule | Status |
|---|---|
| One shared Guest-facing template | `CONFIRMED` |
| No template library | `CONFIRMED` |
| No drag-and-drop page builder | `CONFIRMED` |
| No per-Invitation UI customization; Invitations differ by content, images and data | `CONFIRMED` |
| Owner Dashboard in a Soft Kawaii style, using white, baby pink, cotton candy pink and blush pink | `CONFIRMED` |
| Lavender is not used as a primary colour | `CONFIRMED` |
| Guest UI in a Dreamy Kawaii Japanese Graduation style, mobile-first, with Japanese scenery, cherry blossoms and scrapbook decorations | `CONFIRMED` |
| No copyrighted anime characters | `CONFIRMED` |
| Graduate photos are shown as real photographs, not altered in ways that change the person | `CONFIRMED` |

Palette direction: white, soft white, warm cream, baby pink, blush pink, dusty rose, mocha or deep brown text. `CONFIRMED` (ADR-010). Exact token values and typography: `OPEN QUESTION` (proposed values are in `src/shared/styles/tokens.css`).

## 4. Invitation lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> published : Owner publishes
    published --> keepsake : Owner moves to keepsake
    keepsake --> published : Owner moves back
    published --> closed : Owner closes
    keepsake --> closed : Owner closes
    closed --> published : Owner reopens (if closed_from_status = published)
    closed --> keepsake : Owner reopens (if closed_from_status = keepsake)
```

| State | Owner | Guest |
|---|---|---|
| `draft` | Can view and edit | No access `CONFIRMED` |
| `published` | Full access | Access to enabled features `CONFIRMED` |
| `keepsake` | Full access | Can log in; can view public Album only; RSVP, Guestbook, Countdown and uploads are disabled `CONFIRMED` |
| `closed` | Can reopen to the previous published or keepsake state | Sees a closed-invitation notice; no data is deleted; URL is unchanged `CONFIRMED` |

Additional rules `CONFIRMED`:

- A Draft cannot be closed directly.
- Invitations never expire or are deleted automatically.
- Closing never deletes data.

Note: a transition from `closed` to a state other than the stored `closed_from_status` is not permitted.

## 5. Publish, Draft and Version History

- Draft content is stored separately from published content. `CONFIRMED`
- Each Publish creates an immutable snapshot in `invitation_versions`. Old versions are never overwritten. `CONFIRMED`
- The Owner can view the history of published versions. `CONFIRMED`
- The Owner can restore an earlier version. Restoring creates a new version; the old version is not edited. `CONFIRMED`
- Restore changes only Invitation content. It does not change: Graduate Album and media order; Album progress; RSVP; Guestbook; Shared Memories; Guest sessions; Notifications. `CONFIRMED`
- A Little Message is part of Invitation content and is therefore covered by version snapshots and restore. `CONFIRMED`
- Assets referenced by an older version must remain available. `CONFIRMED`
- Publish must reject a save from a stale editor tab. The mechanism is described in the [database document](../architecture/DATABASE_ARCHITECTURE_V1.2.md#6-draft-revision). `CONFIRMED` (requirement); mechanism `DRAFT`

## 6. Guest management

A Guest has: ID, Invitation ID, name, password hash, and status (`active`, `locked`, `deleted`). `CONFIRMED`

- Guest names are normalized and unique within one Invitation. `CONFIRMED`
- Duplicate names in the same Invitation are not allowed by default. `CONFIRMED`
- Whether a deleted Guest's name can be reused: `OPEN QUESTION`.
- Normalization rules (case, whitespace, Vietnamese diacritics): `OPEN QUESTION`.
- Who may change a password, Owner only or Owner and Guest: `OPEN QUESTION`.

## 7. RSVP

- Options: `attending`, `not_attending`, `maybe`. `CONFIRMED`
- One current response per Guest per Invitation. `CONFIRMED`
- A Guest may change the response while RSVP is open. `CONFIRMED`
- Every change is recorded in history. `CONFIRMED`
- The Owner can open, close and reopen RSVP. `CONFIRMED`
- RSVP is disabled in Keepsake. `CONFIRMED`

## 8. Guestbook

- Each Guest has at most one existing message per Invitation. `CONFIRMED`
- Maximum length 500 characters. `CONFIRMED`
- **Pending**: the Guest may edit or delete the message. `CONFIRMED`
- **Approved**: the Guest may not edit or delete the message. `CONFIRMED`
- **Hidden**: the message still counts as existing and the Guest cannot send a new one. `CONFIRMED`
- Owner actions: approve, pin several messages, hide, delete, restore Hidden. `CONFIRMED`
- When a Guest deletes a Pending message, the record is kept with status `deleted`, and the Guest may send a new message afterward. `CONFIRMED`
- No `rejected` status is added. `CONFIRMED`
- Partial unique index on `(invitation_id, guest_id) WHERE status <> 'deleted'`. `CONFIRMED`

```mermaid
stateDiagram-v2
    [*] --> pending : Guest sends
    pending --> approved : Owner approves
    pending --> deleted : Guest deletes
    pending --> deleted : Owner deletes (OPEN QUESTION)
    approved --> hidden : Owner hides
    hidden --> approved : Owner restores (target state OPEN QUESTION)
    approved --> deleted : Owner deletes (OPEN QUESTION)
```

Open items for the Guestbook:

- Whether an Owner delete sets `deleted` (which would let the Guest post again) or a separate state: `OPEN QUESTION`.
- The state a Hidden message returns to when restored: `OPEN QUESTION`.
- Whether pinning is allowed only for approved messages, and whether pinning has a limit: `OPEN QUESTION`.

## 9. Graduate Album

### 9.1 Presentation and playback `CONFIRMED`

- One Album per Invitation.
- Coverflow shows exactly three media at once. The centre item is prominent; the two sides are smaller, faded and may be partly covered.
- Swipe and drag are supported.
- Tapping the centre item opens fullscreen.
- A media counter is shown.
- Images and videos live in the same Album.
- A video plays only when it is in the centre position. Videos are muted by default and do not loop.
- Auto-advance is optional. Images advance after 7 seconds when auto-advance is on. A video advances when it ends.
- The Album loops.
- Progress is saved per Guest and Invitation: current media, video timestamp, auto-advance preference.

### 9.2 Owner capabilities `CONFIRMED`

Upload many media; track upload progress; retry or cancel; reorder; choose a video thumbnail; crop and rotate without destroying the original; trim video without destroying the original; restore the original; manage Album title, introduction and cover.

### 9.3 Deletion fallback

Status: `CONFIRMED`.

When the current media is deleted, the Guest moves to the nearest valid media by `sort_order`. On a tie, the media after it is preferred. If no valid media remains, `current_media_id` is set to NULL and `video_position_ms` to 0.

### 9.4 Limits `OPEN QUESTION`

Upload limits (file count, size, video duration, MIME allowlist) are deferred to the upload design stage. No limit is set in this documentation.

## 10. Shared Memories

- Displayed as a flip-book. A page can hold several images or videos. `CONFIRMED`
- Senders are not shown and send dates are not shown. `CONFIRMED`
- Only Approved content is shown to all Guests. `CONFIRMED`
- No direct download is offered. `CONFIRMED`
- Guest: uploads multiple files; sorts, previews and removes files before sending; confirms consent; can withdraw a Pending submission. `CONFIRMED`
- Owner: approves or rejects with a reason; may re-approve a rejected submission; deletes submissions; sorts approved content; turns submission on or off. `CONFIRMED`
- Visibility: Pending is Owner only; Rejected is Owner and the submitting Guest; Approved is every Guest allowed into the Invitation. `CONFIRMED`
- Page layout rules (how submissions map to pages): `OPEN QUESTION`.
- Submission statuses beyond Pending, Approved and Rejected (for example Withdrawn and Deleted) are `PROPOSED`. See the [phase 6 document](../implementation/PHASE_6.md).

## 11. A Little Message

- The Owner uploads an existing audio file. `CONFIRMED`
- The Owner can preview, replace, delete and toggle it. `CONFIRMED`
- The Guest presses Play. There is no autoplay. `CONFIRMED`

Accepted audio formats and size limits: `OPEN QUESTION`.

## 12. Countdown

- Shows days, hours, minutes and seconds. `CONFIRMED`
- Uses the event's timezone (IANA name, for example `Asia/Ho_Chi_Minh`). `CONFIRMED`
- On the graduation day it shows a celebration state. `CONFIRMED`
- After the graduation date ends in the event timezone it shows "Sự kiện đã diễn ra". `CONFIRMED` (ADR-011)
- Never displays negative numbers. `CONFIRMED`
- Hidden in Keepsake. `CONFIRMED`

## 13. QR Code

- Each Invitation has its own QR code. `CONFIRMED`
- It opens the correct Invitation. `CONFIRMED`
- It does not bypass login. `CONFIRMED`
- The Owner can download it as PNG. `CONFIRMED`

## 14. Notifications

- Shown only on the Owner Dashboard. No Realtime delivery. `CONFIRMED`
- Event types and their triggers: `OPEN QUESTION` (beyond the examples in the architecture document, which are `PROPOSED`).

## 15. Out of scope

See the [README](../../README.md#product-boundaries).

## 16. Proposed additions from the Guest and Owner design review

Status: all items below are `PROPOSED` and are **not** confirmed requirements. They exist only as a mock-data prototype in the frontend. The Owner must record a decision in [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md) before any of them becomes `CONFIRMED`.

| Item | Status |
|---|---|
| "Open the card" cover before the Guest invitation page | `PROPOSED` |
| Graduate name and a quote under the cover photo | `PROPOSED` |
| Event time, venue name, address, optional end time | `PROPOSED` |
| Month calendar, Google Maps directions link, "add to calendar" file | `PROPOSED` |
| Dress-code suggestion | `PROPOSED` |
| Day schedule (time and activity rows) | `PROPOSED` |
| Contact details (phone, email, Messenger link) | `PROPOSED` |
| Background music from an uploaded audio file, with volume and automatic lowering during "A Little Message" | `PROPOSED` |
| Guestbook and Shared Memories presented together in one flip-book (Album stays a three-media coverflow) | `PROPOSED` |
| Decorative effects (falling petals, snow, sparkles, fireworks), disabled for reduced-motion users | `PROPOSED` |

Open questions: upload limits and accepted formats for background music (`OPEN QUESTION`); how Guestbook messages and Shared Memories are ordered in the combined book (`OPEN QUESTION`, related to ADR-OQ-09).

