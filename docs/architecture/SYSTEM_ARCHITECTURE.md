# GRADUATE: System Architecture

**Status:** `DRAFT`. This document describes the logical architecture. No component below is complete; the frontend has a foundation with mock data only (see the [README](../../README.md#current-implementation-status)). The technology names are the ones used in the design brief; no backend technology has been deployed or verified.

Related: [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md) · [DATABASE_ARCHITECTURE_V1.2.md](DATABASE_ARCHITECTURE_V1.2.md) · [SECURITY_MODEL.md](SECURITY_MODEL.md) · [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md)

## 1. Confirmed architecture decisions

| ID | Decision | Status |
|---|---|---|
| AD-01 | Guest authentication = Edge Functions plus custom Guest sessions | `CONFIRMED` |
| AD-02 | Content model = immutable publish snapshots | `CONFIRMED` |
| AD-03 | Notifications = Owner Dashboard only; no Realtime yet | `CONFIRMED` |
| AD-04 | Restore mode = `invitation_only` | `CONFIRMED` |

Full records are in [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md).

## 2. Logical components

| Component | Responsibility | Status |
|---|---|---|
| Owner Dashboard | Owner UI for Invitations, Guests, content, Album, Shared Memories, RSVP, Guestbook, Notifications | `DRAFT` |
| Guest UI | Single mobile-first Guest template | `DRAFT` |
| Owner authentication | Supabase Auth sign-in for Owners | `DRAFT` |
| Guest authentication | Edge Function login, custom session tokens, lockout | `DRAFT` (AD-01) |
| Invitation resolution | Maps a request to one Invitation and checks its status | `DRAFT` |
| Draft service | Saves Draft content with `draft_revision` checks | `DRAFT` |
| Publish service | Creates an immutable snapshot in `invitation_versions` | `DRAFT` (AD-02) |
| Restore service | Creates a new Version from an older one, changing only Invitation content | `DRAFT` (AD-04) |
| Guest content service | Returns content for the Guest's Invitation and status | `DRAFT` |
| Album service | Playback progress, nearest-valid-media fallback | `DRAFT` |
| Interaction service | RSVP, RSVP history, Guestbook | `DRAFT` |
| Shared Memories service | Submission workflow, moderation, derivative access | `DRAFT` |
| Storage service | Signed upload URLs, derivative access, two-phase deletion | `DRAFT` |
| Notification service | Writes Owner notifications idempotently | `DRAFT` (AD-03) |
| PostgreSQL | Data, RLS, constraints, triggers | `DRAFT` |

```mermaid
flowchart TB
    subgraph Clients
        OD[Owner Dashboard]
        GU[Guest UI]
    end
    subgraph Auth
        SA[Supabase Auth]
        GA[Guest auth Edge Function]
    end
    subgraph Services
        EF[Edge Functions: draft, publish, restore, album, interactions, shared memories, storage]
    end
    subgraph Data
        PG[(PostgreSQL with RLS)]
        PS[(Private Storage buckets)]
    end
    OD --> SA
    OD --> PG
    OD --> EF
    GU --> GA
    GU --> EF
    EF --> PG
    EF --> PS
    OD --> PS
```

## 3. Invitation resolution

Every Guest request carries a session token. The server must resolve it to exactly one Guest, one Invitation and one account status, and reject the request if any of the three does not match. The check runs in each Edge Function before data access. `DRAFT`

## 4. Key flows

### 4.1 Guest login `DRAFT`

```mermaid
sequenceDiagram
    participant G as Guest UI
    participant E as Edge Function
    participant D as PostgreSQL
    G->>E: login(name, password)
    E->>E: rate limit check
    E->>D: find active guest by normalized name and Invitation
    E->>E: verify password hash
    alt success
        E->>D: store token hash in guest_sessions
        E-->>G: opaque session token
    else failure
        E-->>G: generic error (no account enumeration)
    end
```

Session duration and token storage on the client (memory or HttpOnly Secure cookie) are `OPEN QUESTION`.

### 4.2 Publish snapshot `DRAFT`

```mermaid
sequenceDiagram
    participant O as Owner Dashboard
    participant E as Edge Function
    participant D as PostgreSQL
    O->>E: publish(invitation_id, expected_draft_revision)
    E->>D: verify owner and invitation status
    E->>D: insert invitation_versions snapshot from draft
    alt revision matches
        E->>D: set published_version_id
        E-->>O: new version number
    else stale revision
        E-->>O: conflict, reload draft
    end
```

Restore (AD-04) follows the same pattern but copies content from an older version into a new version. Album, RSVP, Guestbook, Shared Memories, sessions and Notifications are not touched.

### 4.3 Guest content access `DRAFT`

The Guest UI requests content through an Edge Function. The function returns only the published version's content, the Album display derivatives allowed for the Guest's current state, and feature flags for the Invitation's status. Pending or Rejected Shared Memories are never included.

### 4.4 Storage upload and download `DRAFT`

```mermaid
sequenceDiagram
    participant U as Uploader (Owner or Guest)
    participant E as Edge Function
    participant S as Private Storage
    participant D as PostgreSQL
    U->>E: request upload(invitation_id, file metadata)
    E->>E: check owner or guest permission and status
    E->>D: create asset row with deletion_status and processing_status pending
    E-->>U: short-lived signed upload URL scoped to invitation path
    U->>S: upload original
    U->>E: confirm upload
    E->>S: validate and create display derivative
    E->>D: set processing_status ready
```

Upload size, count and MIME limits are `OPEN QUESTION`. Validation rules listed here are placeholders for the upload design stage and are not limits.

### 4.5 Album progress `DRAFT`

The client sends position updates for the current Guest and Invitation. When the current media is deleted, the server applies the nearest-valid-media rule from [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#93-deletion-fallback). `CONFIRMED` rule, `DRAFT` mechanism.

### 4.6 RSVP and Guestbook writes `DRAFT`

RSVP changes update the current response and append to `rsvp_history` in one transaction. Guestbook state changes follow the transitions in the product specification. Both are idempotent with respect to retries.

### 4.7 Notifications `DRAFT`

Notifications are written by the same transaction that creates the event they describe, using an idempotency key so that a retry does not create a duplicate. The Owner Dashboard reads them by polling; there is no Realtime channel (AD-03).

## 5. Data flow boundaries

- Owner traffic: Supabase Auth JWT. Owner reads are `SELECT` only under RLS, as proposed for Phase 1 (ADR-P07, ADR-P08). Owner changes run through Edge Functions for privileged operations. Whether any Owner change may also go directly from the client to the database under RLS is `OPEN QUESTION` (ADR-OQ-18). Phase 1 proposes no client write path, so this document does not assume one.
- Guest traffic: Edge Functions only. Guests have no direct database role.
- Storage: originals are private. Guests receive only display derivatives through signed URLs.

## 6. Non-goals for this architecture

- No template library, page builder or per-Invitation UI.
- No Guest self-registration.
- No Realtime channel.
- No public storage bucket.

## 7. Open technical items

| Item | Status |
|---|---|
| Frontend framework and build tooling | `CONFIRMED` (ADR-009) |
| Image and video processing pipeline (library, server or client side) | `OPEN QUESTION` |
| Argon2id runtime compatibility on Deno Edge Runtime | `PROPOSED` (must be verified in Phase 3) |
| Email or other outbound channels | Out of scope: not in the product specification |
