# Phases 0 and 1: Preflight Audit and Core Foundation

**Status:** `PROPOSED`. `NOT IMPLEMENTED`. No audit has been run and no migration has been written.

Related: [MIGRATION_PLAN_V1.0.md](../migrations/MIGRATION_PLAN_V1.0.md) · [DATABASE_ARCHITECTURE_V1.2.md](../architecture/DATABASE_ARCHITECTURE_V1.2.md) · [SECURITY_MODEL.md](../architecture/SECURITY_MODEL.md)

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

### 0.2 Preconditions

- Access to the target Supabase project, with read-only credentials where possible. Credentials are never stored in this repository.
- Confirmation of which project is the target. The project reference is `OPEN QUESTION` because none was supplied.

### 0.3 Files and tables affected

None. Phase 0 writes no schema change. Its output is a report stored outside secret-bearing locations, with only structural facts recorded.

### 0.4 SQL design

Read-only queries only. Illustrative:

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
```

### 0.5 Constraints and indexes

Not applicable. The audit records existing ones.

### 0.6 RLS and security considerations

- The audit account must not be able to write.
- Output must not include secret values, connection strings or token material.

### 0.7 Test cases

| ID | Check | Expected |
|---|---|---|
| P0-01 | PostgreSQL version recorded | Version string captured |
| P0-02 | Public tables listed with RLS flag | Each table has a recorded RLS state |
| P0-03 | Policies listed | Full list captured, or "none" recorded |
| P0-04 | Functions listed with `SECURITY DEFINER` and `search_path` settings | Every definer function is flagged for review |
| P0-05 | Storage buckets listed | Each bucket's public flag recorded; any public bucket is flagged |
| P0-06 | Migration history read | History recorded or "empty" recorded |

### 0.8 Acceptance criteria

- A dated baseline report exists.
- Every `SECURITY DEFINER` function and every public Storage bucket is listed.
- The report contains no secrets.

### 0.9 Rollback and recovery

Not applicable: read-only.

### 0.10 Risks and dependencies

- Risk: the target is production, and an accidental write. Mitigation: read-only role.
- Dependency: Owner confirms target project.

---

## Phase 1: Core Foundation

### 1.1 Scope

Create `owners` and `invitations` with their base constraints, the timestamp trigger, and RLS enabled.

### 1.2 Preconditions

- Phase 0 baseline recorded.
- Owner has reviewed this document and the database design.
- Test environment available for the first run. `OPEN QUESTION` on environment name.

### 1.3 Files and tables affected

- `owners` (new).
- `invitations` (new).
- A private schema for trigger functions (new).

### 1.4 SQL design (DRAFT)

```sql
-- DRAFT: Phase 1 outline
CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TABLE public.owners (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE,
  display_name text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.invitations (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            uuid NOT NULL REFERENCES public.owners (id),
  status              text NOT NULL CHECK (status IN ('draft', 'published', 'keepsake', 'closed')),
  closed_from_status  text CHECK (closed_from_status IN ('published', 'keepsake')),
  published_version_id uuid,
  draft_content       jsonb NOT NULL DEFAULT '{}'::jsonb,
  draft_revision      bigint NOT NULL DEFAULT 0,
  event_date          date,
  event_timezone      text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitations_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT invitations_closed_from_check
    CHECK ((status = 'closed') = (closed_from_status IS NOT NULL))
);

ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
-- No policies are created here; they are added only after review.

CREATE TRIGGER owners_set_updated_at BEFORE UPDATE ON public.owners
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER invitations_set_updated_at BEFORE UPDATE ON public.invitations
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
```

Notes:

- `published_version_id` has no foreign key yet. It is added in Phase 2.
- The rule "a Draft cannot be closed" is enforced by the transition function, which is written in Phase 2 with the publish logic. `DRAFT`.
- Validation of `event_timezone` against the IANA catalogue is a trigger. `DRAFT`.
- The `private` schema is not exposed through the API.

### 1.5 Constraints and indexes

- `UNIQUE (auth_user_id)` on `owners`.
- `UNIQUE (id, owner_id)` on `invitations`.
- CHECKs on `status` and `closed_from_status`.
- Index on `invitations (owner_id)` for owner listing `DRAFT`.

### 1.6 RLS and security considerations

- RLS is enabled on both tables at creation.
- No policy is created until reviewed. As a result, authenticated Owners cannot read their own rows until the policy review is complete. This is intended.
- The `service_role` bypasses RLS, so the Edge Functions that write these tables must check ownership explicitly.
- The trigger function is `SECURITY INVOKER` with an empty `search_path`. It does not need `SECURITY DEFINER`.

### 1.7 Test cases (P1-01 to P1-16)

| ID | Test | Expected |
|---|---|---|
| P1-01 | Insert an owner with a unique `auth_user_id` | Row created |
| P1-02 | Insert a second owner with the same `auth_user_id` | Rejected by UNIQUE |
| P1-03 | Insert an invitation for an existing owner | Row created with `draft_revision = 0` |
| P1-04 | Insert an invitation with `owner_id` that does not exist | Rejected by FK |
| P1-05 | Insert an invitation with `status = 'archived'` | Rejected by CHECK |
| P1-06 | Insert an invitation with `status = 'closed'` and `closed_from_status = NULL` | Rejected by CHECK |
| P1-07 | Insert an invitation with `status = 'draft'` and `closed_from_status = 'published'` | Rejected by CHECK |
| P1-08 | Insert an invitation with `closed_from_status = 'draft'` | Rejected by CHECK |
| P1-09 | `draft_revision` is NOT NULL and defaults to 0 | Insert without the column yields 0; explicit NULL rejected |
| P1-10 | Update an invitation's title or draft and check `updated_at` | `updated_at` advances |
| P1-11 | Trigger function has an empty `search_path` and lives in `private` | Verified from `pg_proc` |
| P1-12 | RLS is enabled on `owners` and `invitations` | `rowsecurity = true` for both |
| P1-13 | No policies exist on `owners` or `invitations` | Empty result from `pg_policy` |
| P1-14 | An `anon` role query on `invitations` returns no rows | Zero rows (RLS with no policy) |
| P1-15 | A non-owner `authenticated` user cannot update another owner's invitation | Zero rows or permission error |
| P1-16 | A Draft cannot transition directly to `closed` | Rejected by the transition function `DRAFT`; this test is run when the function exists, and until then is `NOT IMPLEMENTED` |

Tests P1-01 to P1-14 can run on a fresh test database. P1-15 and P1-16 depend on policy and function work and are blocked until those exist.

### 1.8 Acceptance criteria

- All 16 Phase 1 tests pass in the test environment, with results recorded. Until then, the status is `NOT IMPLEMENTED`.
- RLS is enabled on both tables.
- No policy exists that has not been reviewed.
- The trigger function is in `private` with an empty `search_path`.

### 1.9 Rollback and recovery

- Rollback drops the two tables and the trigger function. Permitted **only** in an empty test environment, never in production. `CONFIRMED` (from the brief)
- For production, a problem is fixed by a new forward migration. `PROPOSED`

### 1.10 Risks and dependencies

| Risk | Mitigation |
|---|---|
| Missing policies block Owner reads during early testing | Expected; tests use the service path or a test policy that is removed before review |
| `event_timezone` accepts invalid zones | Validation trigger; test P1-05 family |
| Early rollback in a shared environment | Rollback restricted to empty test databases |

Dependencies: Phase 0 baseline; Owner review; Supabase Auth user table present.
