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
| ADR-012 | Owner and Guest business writes go through Edge Functions; reads may use RLS-protected Data API access; direct binary upload uses a signed URL from an Edge Function | `CONFIRMED` |
| ADR-013 | Shared Memories media has separate `original_storage_path` and `display_storage_path`; upload is authorized by an Edge Function, transferred directly to Storage, then verified | `CONFIRMED` |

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
    OD -.->|"reads under RLS"| PG
    OD -->|"business writes"| EF
    OD -->|"binary upload with signed URL"| PS
    GU --> GA
    GU -->|"business writes"| EF
    GU -.->|"reads, currently documented route"| EF
    GU -->|"binary upload with signed URL"| PS
    EF --> PG
    EF --> PS
```

Guest reads are shown through Edge Functions because that is the route documented in section 4.3. Whether Guest reads may instead use RLS-protected Data API access is `OPEN QUESTION`.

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

The Guest UI requests content through an Edge Function. The function returns only the published version's content, the Album display derivatives allowed for the Guest's current state, and feature flags for the Invitation's status. Pending or Rejected Shared Memories are never included. This is the documented Guest read route. Whether Guest reads remain Edge-Function-only or may use RLS-protected Data API access is `OPEN QUESTION`, and this section does not decide it.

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
    E->>S: verify uploaded object
    E->>S: create display derivative, original kept (infrastructure OPEN QUESTION)
    E->>D: set processing_status ready
```

This generic flow is `DRAFT`, and it is not a confirmed architecture decision. Any verification or processing step in this sequence, including `processing_status`, `deletion_status` and the verification step, belongs to the generic asset design (Album and invitation assets). None of them is a confirmed Shared Memories schema field, and this section does not add or imply any column or table for Shared Memories media.

The Edge Function authorizes every upload, and binary transfer goes directly to Storage with the signed URL (ADR-012). Issuing a signed URL does not by itself prove that the upload completed. The confirmed verification requirement for Shared Memories is in section 4.8 (ADR-013). Shared Memories uploads follow that stricter flow.

Upload size, count and MIME limits are `OPEN QUESTION`. Validation rules listed here are placeholders for the upload design stage and are not limits.

### 4.5 Album progress `DRAFT`

The client sends position updates for the current Guest and Invitation through an Edge Function, because progress is a Guest business write (ADR-012). When the current media is deleted, the server applies the nearest-valid-media rule from [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#93-deletion-fallback). `CONFIRMED` rule, `DRAFT` mechanism.

### 4.6 RSVP and Guestbook writes `DRAFT`

RSVP and Guestbook writes from Owners and Guests go through Edge Functions (ADR-012). RSVP changes update the current response and append to `rsvp_history` in one transaction. Guestbook state changes follow the transitions in the product specification. Both are idempotent with respect to retries.

### 4.7 Notifications `DRAFT`

Notifications are written by the same transaction that creates the event they describe, using an idempotency key so that a retry does not create a duplicate. The Owner Dashboard reads them by polling; there is no Realtime channel (AD-03).

### 4.8 Shared Memories upload `CONFIRMED` steps (ADR-012, ADR-013); details `OPEN QUESTION`

The confirmed steps are:

1. The frontend requests upload authorization from an Edge Function.
2. The Edge Function authenticates and authorizes the caller, validates the applicable upload rules, and issues a signed upload URL.
3. The frontend uploads the binary file directly to Supabase Storage using that URL.
4. The uploaded object must eventually be verified before the media is treated as ready.

```mermaid
sequenceDiagram
    participant G as Guest UI
    participant E as Edge Function
    participant S as Private Storage
    G->>E: request upload authorization
    E->>E: authenticate and authorize caller
    E->>E: validate applicable upload rules
    E-->>G: signed upload URL
    G->>S: upload binary directly with signed URL
    Note over E,S: Verification is required before the media is treated as ready. Trigger, performing component and how results are recorded: OPEN QUESTION
```

- **Paths.** `original_storage_path` and `display_storage_path` both belong to `shared_memory_media`. `original_storage_path` identifies the preserved original. `display_storage_path` identifies the optimized derivative for display. Derivative generation never overwrites the original (ADR-013).
- **Not yet decided (`OPEN QUESTION`):**
  - what triggers verification;
  - which component performs verification;
  - how verification results are represented or persisted;
  - when the `shared_memory_media` row is created, and when its storage paths are populated;
  - the verification mechanism itself;
  - upload limits, MIME allowlist, file size, count and video duration;
  - signed URL lifetime, revocation and outstanding URL behaviour;
  - retries and failure handling, orphan cleanup, rejected-file retention, and video transcoding and derivative-generation infrastructure.
- **Signed URL is not proof of upload.** Issuing a signed URL does not show that the upload completed. The media is not treated as ready until the uploaded object has been verified (ADR-013).
- **Moderation is separate.** Moderation state (Pending, Approved, Rejected) is not the same as media processing state. This flow does not merge them (ADR-013).
- **Not a confirmed Shared Memories schema.** No database column or table is added or implied for Shared Memories media status or processing by this section.

## 5. Data flow boundaries

- **Owner writes:** Owner business writes go through Edge Functions, after authentication and authorization (ADR-012). The frontend does not mutate business tables through the Supabase Data API.
- **Owner reads:** Owner reads may use Supabase Data API access protected by RLS (ADR-012). The Phase 1 read-only policy model is `PROPOSED` (ADR-P07, ADR-P08).
- **Owner binary upload:** binary transfer may go directly to Storage using a signed upload URL issued by an authorized Edge Function (ADR-012).
- **Guest writes:** all Guest business writes go through Edge Functions (ADR-012).
- **Guest reads:** the documented route is Edge Functions only (section 4.3). Guests have no direct database role in the current design (ADR-001). Whether Guest reads may instead use RLS-protected Data API access is `OPEN QUESTION`.
- **Guest binary upload:** Guests may transfer binaries directly to Storage using a signed upload URL issued by an Edge Function (ADR-012).
- **Storage:** originals are private. For Shared Memories, the original is preserved and never overwritten by derivative generation (ADR-013). Guests receive only display derivatives through signed URLs.
- **Lifecycle permissions:** which operations each Invitation lifecycle state permits for Edge Function writes is `OPEN QUESTION` (ADR-OQ-18).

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
| Guest reads: Edge-Function-only or RLS-protected Data API access | `OPEN QUESTION` |
| Permitted Edge Function writes per Invitation lifecycle state | `OPEN QUESTION` (ADR-OQ-18) |
| Upload limits, MIME allowlist, file size, count and video duration | `OPEN QUESTION` (ADR-OQ-05) |
| Signed URL lifetime, revocation and outstanding URL behaviour after permission changes | `OPEN QUESTION` (lifetime also ADR-OQ-13) |
| Media processing lifecycle, retry and failure handling; video transcoding and derivative generation | `OPEN QUESTION` |
| Verification of uploaded objects: mechanism and how verified state is represented | `OPEN QUESTION` |
| Guest authentication and session verification details | `OPEN QUESTION` (ADR-OQ-02, ADR-OQ-03) |
| Email or other outbound channels | Out of scope: not in the product specification |
