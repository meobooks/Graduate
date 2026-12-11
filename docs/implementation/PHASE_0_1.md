# Phases 0 and 1: Preflight Audit and Core Foundation

**Status:** `PROPOSED`. `NOT IMPLEMENTED`. This document is the documented baseline: the Phase 0 audit checklist is a `PROPOSED` design. No audit has been run against any database, no audit report is committed to this repository, and no migration has been written. The SQL in this document is `DRAFT` and must be reviewed before any migration is created from it.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) · [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md)

---

## Phase 0: Preflight and Baseline

### 0.1 Scope

A read-only audit of the target database before any change. The audit records the state so that later phases can detect drift.

Audit items from the brief:

- PostgreSQL version.
- Current role and timezone.
- Tables and views.
- Columns.
- Constraints.
- Indexes.
- RLS flags.
- Policies.
- Functions.
- Triggers.
- Storage buckets.
- Migration history through the Supabase CLI.

Added for Phase 1 authorization checks (`DRAFT`):

- Current table privileges (`GRANT`s) on `public` tables for `PUBLIC`, `anon`, `authenticated` and `service_role`. A grant to `PUBLIC` applies to every role, so it is checked separately.
- Default privileges (`pg_default_acl`), which apply to tables created later. These are recorded separately from current privileges.
- The Data API exposed-schema setting in the project configuration.
- Presence of the `auth.users` table, which Phase 1 references.

### 0.2 Preconditions

- Access to the target Supabase project, with read-only credentials where possible. Credentials are never stored in this repository.
- Confirmation of which project is the target. The project reference is `OPEN QUESTION` because none was supplied.

### 0.3 Files and tables affected

None. Phase 0 writes no schema change. Its output is a report stored outside secret-bearing locations, with only structural facts recorded.

### 0.4 SQL design

Read-only queries only. Illustrative `DRAFT`:

```sql
-- DRAFT: read-only catalogue checks
SELECT version();
SELECT current_user, current_setting('TIMEZONE');
SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
SELECT polname, polrelid::regclass, polcmd FROM pg_policy;
SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'public';
SELECT proname, prosecdef, proconfig FROM pg_proc JOIN pg_namespace n ON n.oid = pronamespace WHERE n.nspname IN ('public', 'private');
SELECT tgname, tgrelid::regclass FROM pg_trigger WHERE NOT tgisinternal;
SELECT id, public FROM storage.buckets;

-- DRAFT: current privileges read from the ACL. Grantee 0 means PUBLIC.
-- A NULL relacl means default privileges apply; aclexplode returns no rows for it.
SELECT c.relname AS table_name,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
       a.privilege_type
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(c.relacl) AS a
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v')
ORDER BY 1, 2, 3;
SELECT defaclrole::regrole, defaclnamespace::regnamespace, defaclobjtype, defaclacl
FROM pg_default_acl;
SELECT to_regclass('auth.users') IS NOT NULL AS auth_users_exists;
```

The `pg_default_acl` query shows default privileges. They do not change the privileges of existing tables, so the current-privilege query above is the authority for existing objects.

The Data API exposed-schema list is read from the project's API settings, not from SQL. It is recorded manually (see test P0-08).

### 0.5 Constraints and indexes

Not applicable. The audit records existing ones.

### 0.6 RLS and security considerations

- The audit account must not be able to write.
- Output must not include secret values, connection strings, API keys or token material.
- The audit records privileges as they are. It does not change them.

### 0.7 Test cases

| ID | Check | Expected |
|---|---|---|
| P0-01 | PostgreSQL version recorded | Version string captured |
| P0-02 | Public tables listed with RLS flag | Each table has a recorded RLS state |
| P0-03 | Policies listed | Full list captured, or "none" recorded |
| P0-04 | Functions listed with `SECURITY DEFINER` and `search_path` settings | Every definer function is flagged for review |
| P0-05 | Storage buckets listed | Each bucket's public flag recorded; any public bucket is flagged |
| P0-06 | Migration history read | History recorded or "empty" recorded |
| P0-07 | Current privileges on `public` tables recorded from the ACL, including `PUBLIC`, `anon` and `authenticated`; default privileges recorded separately | Any privilege on `owners` or `invitations` for `PUBLIC`, `anon` or `authenticated` is flagged. A grant to `PUBLIC` is flagged even when `anon` and `authenticated` have none |
| P0-08 | Data API exposed-schema list recorded from project settings | Recorded list includes `public`; `private` and `auth` are not in it. Manual check |
| P0-09 | `auth.users` exists and the migration role can reference it | `auth_users_exists = true`; the role holds the `REFERENCES` privilege on `auth.users` |

### 0.8 Acceptance criteria

- A dated baseline report exists.
- Every `SECURITY DEFINER` function and every public Storage bucket is listed.
- Every privilege on `owners` and `invitations` for `PUBLIC`, `anon` or `authenticated` is listed, with current and default privileges kept apart.
- The Data API exposed-schema list is recorded.
- The report contains no secrets.

### 0.9 Rollback and recovery

Not applicable: read-only.

### 0.10 Risks and dependencies

- Risk: the target is production, and an accidental write. Mitigation: read-only role.
- Risk: default privileges silently expose new tables through the Data API. Mitigation: P0-07 and P0-08, and explicit `REVOKE`s in Phase 1.
- Dependency: Owner confirms target project.

---

## Phase 1: Core Foundation

### 1.1 Scope

Create `owners` and `invitations` with their base constraints, the internal trigger functions, the Owner read-only authorization model, and RLS enabled.

This phase does not add: Guest tables, Album, RSVP, Guestbook, Shared Memories, notifications, feature switches, or any write path for clients.

### 1.2 Preconditions

- Phase 0 baseline recorded, including P0-07 to P0-09.
- Owner has reviewed this document and the database design.
- Test environment available for the first run. Environment name is `OPEN QUESTION`.
- The `slug` decision is either recorded or explicitly deferred (see section 1.13). Phase 1 does not depend on it.

### 1.3 Files and tables affected

- `owners` (new).
- `invitations` (new).
- Schema `private` (new), holding trigger functions only.
- Policies `owners_select_own` and `invitations_select_own` (new, `PROPOSED` pending review).
- Privileges on `owners` and `invitations` for `PUBLIC`, `anon` and `authenticated` (revoked, then `SELECT` re-granted to `authenticated` explicitly).

### 1.4 Phase 1 design decisions

| Item | Decision | Status |
|---|---|---|
| `owners.auth_user_id` references `auth.users(id)` with `ON DELETE RESTRICT` | Adds a database-level link from each Owner profile to its Supabase Auth user, and blocks deletion of an auth user that still owns a profile | `PROPOSED` (task requirement; design only, not deployed) |
| `invitations.draft_content` must be a JSON object | CHECK `jsonb_typeof(draft_content) = 'object'` | `DRAFT` |
| `invitations.draft_revision >= 0` | CHECK | `DRAFT` |
| `published_version_id` foreign key | Deferred to Phase 2, after `invitation_versions` exists | `DRAFT` (consistent with the migration plan) |
| `closed_from_status` records only `published` or `keepsake`, and only on a closed Invitation | Column CHECK plus the transition guard in section 1.5 | `DRAFT` |
| Draft cannot transition directly to Closed | Enforced by `private.guard_invitation_status()` in Phase 1 | Rule `CONFIRMED` (product spec 4.3); mechanism `DRAFT` |
| `slug` | Not in the Phase 1 schema | `OPEN QUESTION` |
| Internal schema name | `private`, used consistently across these documents. `app_private` is not used anywhere | `DRAFT` |
| `SECURITY DEFINER` | Not used in Phase 1 | `DRAFT` (see [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md#7-internal-schema-and-security-definer)) |

Note on Phase 2: the full status transition function (publish, keepsake, reopen rules) is still written in Phase 2. The Phase 1 guard covers only the transitions Phase 1 must prevent.

### 1.5 SQL design

```sql
-- DRAFT: Phase 1 outline (revised)

-- Internal schema: trigger and check functions only, not exposed through the Data API
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_invitation_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status = 'closed' AND OLD.status IS DISTINCT FROM 'closed' THEN
    IF OLD.status = 'draft' THEN
      RAISE EXCEPTION 'a draft invitation cannot be closed directly'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.closed_from_status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'closed_from_status must record the status the invitation was closed from'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.check_event_timezone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names AS z
    WHERE z.name = NEW.event_timezone
  ) THEN
    RAISE EXCEPTION 'invalid IANA timezone: %', NEW.event_timezone
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.set_updated_at(),
  private.guard_invitation_status(),
  private.check_event_timezone()
FROM PUBLIC, anon, authenticated;

CREATE TABLE public.owners (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE
    REFERENCES auth.users (id) ON DELETE RESTRICT,
  display_name text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.invitations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id             uuid NOT NULL REFERENCES public.owners (id),
  status               text NOT NULL
    CHECK (status IN ('draft', 'published', 'keepsake', 'closed')),
  closed_from_status   text
    CHECK (closed_from_status IN ('published', 'keepsake')),
  published_version_id uuid,  -- foreign key added in Phase 2
  draft_content        jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(draft_content) = 'object'),
  draft_revision       bigint NOT NULL DEFAULT 0
    CHECK (draft_revision >= 0),
  event_date           date,
  event_timezone       text NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitations_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT invitations_closed_from_check
    CHECK ((status = 'closed') = (closed_from_status IS NOT NULL))
);

CREATE INDEX invitations_owner_id_idx ON public.invitations (owner_id);

CREATE TRIGGER owners_set_updated_at BEFORE UPDATE ON public.owners
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER invitations_set_updated_at BEFORE UPDATE ON public.invitations
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER invitations_guard_status BEFORE UPDATE OF status, closed_from_status
  ON public.invitations
  FOR EACH ROW EXECUTE FUNCTION private.guard_invitation_status();

CREATE TRIGGER invitations_check_timezone BEFORE INSERT OR UPDATE OF event_timezone
  ON public.invitations
  FOR EACH ROW EXECUTE FUNCTION private.check_event_timezone();

ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
```

Notes:

- `closed_from_status` is set by the application when closing. It must equal the status the Invitation had before closing. The guard enforces this. Reopen rules are Phase 2.
- The guard runs only on `UPDATE`. A row inserted directly with `status = 'closed'` is accepted when `closed_from_status` is `'published'` or `'keepsake'`. Whether a new Invitation may start closed is `OPEN QUESTION` (section 1.13). Phase 1 does not block it, and the gap is recorded so it is not assumed to be impossible.
- Draft-to-Closed is rejected by `guard_invitation_status()`, which runs as a `BEFORE UPDATE` trigger. Trigger functions run before the row's CHECK constraints are evaluated, so the guard's explicit draft branch is the primary control. The CHECK on `closed_from_status` (which cannot be `'draft'`) is a second, independent layer.
- `event_timezone` uses exact matching against the IANA catalogue. Case handling is `OPEN QUESTION`.
- Slug is intentionally absent (section 1.13).

### 1.6 Constraints and indexes

- `UNIQUE (auth_user_id)` on `owners`, which also provides the index for the Owner lookup.
- `FOREIGN KEY (auth_user_id) REFERENCES auth.users (id) ON DELETE RESTRICT` on `owners`.
- `UNIQUE (id, owner_id)` on `invitations`.
- CHECKs on `status`, `closed_from_status`, `closed_from_status` consistency, `draft_content` object type, and `draft_revision >= 0`.
- Index `invitations_owner_id_idx` on `invitations (owner_id)`.

### 1.7 Authorization model for Phase 1

Phase 1 checks four separate configurations. A policy alone does not grant access, and a grant alone does not restrict rows. Both must be correct.

| Layer | What it controls | Where it is set | Phase 1 setting | Verified by |
|---|---|---|---|---|
| RLS policies | Which rows a role may see or change | SQL `CREATE POLICY` | `SELECT` only, owner-scoped, for `authenticated` | P1-13, P1-15, P1-17, P1-21, P1-22 |
| Table privileges | Which operations a role may attempt at all | SQL `GRANT` / `REVOKE` | `PUBLIC` and `anon`: none. `authenticated`: `SELECT` only. No client writes | P1-14, P1-18 to P1-20 |
| Data API exposure | Which schemas and tables the HTTP API serves | Project API settings | `public` only. `private` and `auth` are not exposed | P0-08, P1-33 |
| `service_role` | Bypasses RLS entirely | Key held by Edge Functions only | Used only with explicit checks (section 1.9) | P1-31, P1-32 |

#### 1.7.1 Owner read policies `PROPOSED`

The policies below are the minimal read model. They are created only after review.

```sql
-- PROPOSED: Phase 1 read policies, created after review
CREATE POLICY owners_select_own ON public.owners
  FOR SELECT TO authenticated
  USING (auth_user_id = (SELECT auth.uid()));

CREATE POLICY invitations_select_own ON public.invitations
  FOR SELECT TO authenticated
  USING (
    owner_id IN (
      SELECT o.id
      FROM public.owners AS o
      WHERE o.auth_user_id = (SELECT auth.uid())
    )
  );
```

Behaviour:

- An Owner sees only their own profile row.
- An Owner sees only Invitations whose `owner_id` is their own profile ID. The subquery runs under the `owners` policy, so it resolves only the caller's profile.
- No `INSERT`, `UPDATE`, `DELETE` or `FOR ALL` policy exists in Phase 1.

#### 1.7.2 Privileges `DRAFT`

```sql
-- DRAFT: explicit privileges, applied with the tables
REVOKE ALL ON public.owners, public.invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.owners, public.invitations TO authenticated;
```

- `PUBLIC`, `anon` and `authenticated` hold no privilege on either table before the `GRANT`. `PUBLIC` must be revoked explicitly: a grant to `PUBLIC` applies to every role, including `anon` and `authenticated`, even when those roles are revoked. Phase 0 (P0-07) checks for it, and P1-14 checks it after the migration.
- A request with only the anon key returns permission denied before RLS is evaluated.
- `authenticated` has `SELECT` only. Without `INSERT`, `UPDATE` or `DELETE` privileges, client writes fail even if a write policy were added by mistake. Adding a write privilege needs its own review.
- Column privileges are not needed in Phase 1 because clients cannot update.

#### 1.7.3 Writes go through Edge Functions

- In Phase 1, every write to `owners` and `invitations` is performed by an Edge Function using `service_role`, after the checks in section 1.9.
- Owners do not write these tables directly from the client.
- Future write paths (Draft save, Publish, status changes) are Phase 2 designs and must each be reviewed. Any future client write requires its own policy with `USING`, `WITH CHECK`, a matching `SELECT` policy, and a grant.

#### 1.7.4 Guest access

- Guests have no Supabase Auth user and no database role of their own.
- Guest requests use the anon key only to reach Edge Functions. `PUBLIC` and `anon` have no table privilege (section 1.7.2), so a Guest cannot read `owners` or `invitations` directly.
- Guest data access is covered in [PHASE_3.md](PHASE_3.md).

#### 1.7.5 Rules for future policies

- No broad `FOR ALL` policy.
- Any `UPDATE` policy needs both `USING` and `WITH CHECK`, and a `SELECT` policy that lets the same row be read.
- Any new policy is reviewed before it is created.

### 1.8 Internal trigger schema

- The internal schema is `private`. This name is used in this document, in [PHASE_2.md](PHASE_2.md), and in [PHASE_7.md](PHASE_7.md). `app_private` is not used.
- Trigger functions are `SECURITY INVOKER` with `SET search_path = ''`. Every reference in their bodies must be schema-qualified.
- `SECURITY DEFINER` is not used in Phase 1. Any later need requires a documented requirement and a separate security review before it is added.

### 1.9 Edge Function boundary

Supabase `service_role` bypasses RLS. Any Edge Function that uses it must:

1. Authenticate the caller before any data access. Owners are authenticated with a verified Supabase Auth token. Guests are authenticated with their custom session token.
2. Resolve the caller to exactly one `owners` row, or one `guests` row for Guests.
3. Load the target Invitation and verify that `invitations.owner_id` equals the resolved Owner's `id`. For Guests, verify that the Guest's `invitation_id` equals the requested Invitation.
4. Check that the Invitation's lifecycle state permits the requested operation, using the rules in [PRODUCT_SPEC.md](../product/PRODUCT_SPEC.md#4-invitation-lifecycle). The permitted-operation matrix for each state is `OPEN QUESTION` for writes beyond Phase 1.
5. Only then read or write, using the narrowest query.

RLS is not a substitute for these checks. Omitting any step is a security defect even when RLS would have blocked the same request for a client.

### 1.10 Test cases

Tests P1-01 to P1-30 run on a fresh test database. Tests P1-31 and P1-32 are blocked until an Edge Function exists. P1-33 is a manual settings check. Role-based tests impersonate `anon` or `authenticated` and set the caller's JWT claims inside a test transaction.

| ID | Test | Expected |
|---|---|---|
| P1-01 | Insert an owner whose `auth_user_id` exists in `auth.users` and is unique | Row created |
| P1-02 | Insert a second owner with the same `auth_user_id` | Rejected by UNIQUE |
| P1-03 | Insert an invitation for an existing owner | Row created with `draft_revision = 0` and `draft_content = '{}'` |
| P1-04 | Insert an invitation with an `owner_id` that does not exist | Rejected by FK |
| P1-05 | Insert an invitation with `status = 'archived'` | Rejected by CHECK |
| P1-06 | Insert with `status = 'closed'` and `closed_from_status = NULL` | Rejected by CHECK |
| P1-07 | Insert with `status = 'draft'` and `closed_from_status = 'published'` | Rejected by CHECK |
| P1-08 | Insert with `closed_from_status = 'draft'` | Rejected by CHECK |
| P1-09 | Insert with `draft_revision` omitted, then with `draft_revision = NULL` | Omitted gives 0; NULL rejected |
| P1-10 | Update `draft_content` on an existing invitation | `updated_at` advances; `created_at` unchanged |
| P1-11 | Inspect `private` trigger functions in `pg_proc`; then revoke `EXECUTE` as in section 1.5 and update a row | Functions are `SECURITY INVOKER` with `search_path = ''`; triggers still fire and `updated_at` still changes |
| P1-12 | RLS state of both tables | `rowsecurity = true` for `owners` and `invitations` |
| P1-13 | List policies on both tables | Exactly `owners_select_own` and `invitations_select_own`, both `SELECT` to `authenticated`. No `INSERT`, `UPDATE`, `DELETE` or `ALL` policy |
| P1-14 | `anon` reads `owners` and `invitations`; `aclexplode` on both tables lists no grant to `PUBLIC` | Permission denied; no `PUBLIC` grant present |
| P1-15 | Owner A reads Owner B's `owners` row | Zero rows |
| P1-16 | Direct `UPDATE` of an invitation from `draft` to `closed`, with `closed_from_status = 'draft'` | Rejected by `guard_invitation_status()`, which runs first as a `BEFORE UPDATE` trigger. The CHECK on `closed_from_status` is a second layer and would also reject `'draft'`. Status unchanged |
| P1-17 | Owner A reads Owner B's invitations | Zero rows |
| P1-18 | `authenticated` inserts into `owners` | Permission denied |
| P1-19 | `authenticated` updates `invitations` (`status`, `draft_content`, `draft_revision`) | Permission denied |
| P1-20 | `authenticated` deletes from `owners` or `invitations` | Permission denied |
| P1-21 | Owner A reads own `owners` row (positive control) | One row returned |
| P1-22 | Owner A reads invitations (positive control) | Only rows whose `owner_id` is Owner A's `id` |
| P1-23 | Insert an owner whose `auth_user_id` is not in `auth.users` | Rejected by FK |
| P1-24 | Delete an `auth.users` row that an owner references. Run in a throwaway test project only | Rejected by `ON DELETE RESTRICT` |
| P1-25 | Set `draft_content` to an array, a string, a number, or NULL | Rejected by CHECK (NULL by NOT NULL) |
| P1-26 | Set `draft_revision = -1` | Rejected by CHECK |
| P1-27 | Update `status` from `published` to `closed` with `closed_from_status = 'published'` | Accepted; `status = 'closed'` |
| P1-28 | Update `status` from `published` to `closed` with `closed_from_status = 'keepsake'` | Rejected by `guard_invitation_status` |
| P1-29 | Insert with `event_timezone = 'Mars/Olympus'` | Rejected by `check_event_timezone` |
| P1-30 | Insert with `event_timezone = 'Asia/Ho_Chi_Minh'` | Accepted |
| P1-31 | Edge Function called with Owner A's valid token, targeting Owner B's invitation, using `service_role` | Refused by the section 1.9 ownership check; no data read or written. **Blocked:** no Edge Function exists. `NOT IMPLEMENTED` |
| P1-32 | Edge Function called by a valid Owner for an invitation whose state does not permit the operation | Refused by the section 1.9 lifecycle check. **Blocked:** the permitted-operation matrix is `OPEN QUESTION` beyond Phase 1. `NOT IMPLEMENTED` |
| P1-33 | Review the Data API exposed-schema setting | Lists `public` only; `private` and `auth` are not exposed. Manual check, result recorded |

Slug tests are not included. There is no slug column in Phase 1, so no slug format or uniqueness test exists until the slug decision is recorded (section 1.13).

### 1.11 Acceptance criteria

- Tests P1-01 to P1-30 and P1-33 pass in the test environment, with results recorded.
- P1-31 and P1-32 are recorded as blocked until the relevant Edge Functions exist and then pass.
- RLS is enabled on both tables.
- Only the two reviewed `SELECT` policies exist. No write policy exists.
- `PUBLIC` and `anon` have no table privilege on either table. `authenticated` has `SELECT` only.
- Trigger functions are in `private`, `SECURITY INVOKER`, with an empty `search_path`.
- No slug column exists.

Until these are recorded, the status of Phase 1 is `NOT IMPLEMENTED`.

### 1.12 Rollback and recovery

- Rollback drops the two tables, the `private` trigger functions and the policies. It is permitted **only** in an empty test environment, never in production. `CONFIRMED` (from the brief)
- For production, a problem is fixed by a new forward migration. `PROPOSED`
- Removing a grant or policy is a schema change and follows the same rule.

### 1.13 Open questions for this phase

| Item | Status | Why it matters |
|---|---|---|
| `slug`: format, generation, uniqueness scope (global or per Owner), mutability after publish, reserved words, and whether it is public | `OPEN QUESTION` | The current product docs do not define routing. PRODUCT_SPEC says the URL is kept when an Invitation is closed, and that each QR code opens the correct Invitation. Neither defines a slug. No slug column or test is added until the Owner confirms these points |
| Account deletion: what happens to Owner data when a Supabase Auth user is deleted | `OPEN QUESTION` | `ON DELETE RESTRICT` blocks deletion while a profile exists. The retention and deletion behaviour must be decided |
| Target test environment name | `OPEN QUESTION` | Needed for P1-01 to P1-30 |
| Role that runs the migration | `OPEN QUESTION` | It needs the `REFERENCES` privilege on `auth.users` (P0-09) |
| `event_timezone` case handling | `OPEN QUESTION` | Exact matching is used for now |
| Whether a new Invitation may be inserted directly as `closed` | `OPEN QUESTION` | Phase 1 does not block it (see the note in section 1.5) |

### 1.14 Dependencies on other documents

This revision synchronizes the following documents with this phase. Their wording must stay the same:

- [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) sections 3.1, 3.2 and 3.2a: the `auth.users` foreign key, the `draft_content` and `draft_revision` CHECKs, the Phase 1 guard, the `event_timezone` trigger, and the Phase 1 access model.
- [PHASE_2.md](PHASE_2.md): Phase 2 extends the Phase 1 guard and does not reintroduce the Draft-to-Closed rule.
- [ARCHITECTURE_DECISIONS.md](../decisions/ARCHITECTURE_DECISIONS.md): the slug, closed-insert, and account-deletion questions as `OPEN QUESTION`; the Phase 1 policy and privilege model, guard placement and auth FK as `PROPOSED`.

Still to be updated in a separate, scoped change: [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md) section 6 names only `anon` and `authenticated` when it describes privileges. It must also name `PUBLIC`.

### 1.15 Risks and dependencies

| Risk | Mitigation |
|---|---|
| Missing policies block Owner reads during early testing | Expected until the two policies are reviewed. Positive controls P1-21 and P1-22 run after review |
| Default privileges expose new tables through the Data API | Explicit `REVOKE` in section 1.7.2; P0-07, P0-08, P1-14, P1-33 |
| Client writes added by mistake | No write grant or write policy; P1-18 to P1-20 |
| `event_timezone` accepts invalid zones | Validation trigger; P1-29 and P1-30 |
| Draft closed directly by a client or a buggy function | `BEFORE UPDATE` guard trigger (primary) and CHECK on `closed_from_status` (second layer); P1-16 |
| Edge Function skips an ownership check because `service_role` bypasses RLS | Checklist in section 1.9; P1-31 and P1-32 once the function exists |
| Early rollback in a shared environment | Rollback restricted to empty test databases |

Dependencies: Phase 0 baseline; Owner review; the Supabase Auth `auth.users` table present; the Owner's decisions in section 1.13.
