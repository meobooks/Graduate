-- Phase 1: Core Foundation (owners, invitations). Reviewed against docs/implementation/PHASE_0_1.md.
-- Applied to the Supabase project "GRADUATE" on 2026-12-13 as migration "phase1_core_foundation".
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_invitation_status()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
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
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names AS z WHERE z.name = NEW.event_timezone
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
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users (id) ON DELETE RESTRICT,
  display_name text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.invitations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id             uuid NOT NULL REFERENCES public.owners (id),
  status               text NOT NULL CHECK (status IN ('draft', 'published', 'keepsake', 'closed')),
  closed_from_status   text CHECK (closed_from_status IN ('published', 'keepsake')),
  published_version_id uuid,
  draft_content        jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(draft_content) = 'object'),
  draft_revision       bigint NOT NULL DEFAULT 0 CHECK (draft_revision >= 0),
  event_date           date,
  event_timezone       text NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitations_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT invitations_closed_from_check CHECK ((status = 'closed') = (closed_from_status IS NOT NULL))
);

CREATE INDEX invitations_owner_id_idx ON public.invitations (owner_id);

CREATE TRIGGER owners_set_updated_at BEFORE UPDATE ON public.owners
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER invitations_set_updated_at BEFORE UPDATE ON public.invitations
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER invitations_guard_status BEFORE UPDATE OF status, closed_from_status
  ON public.invitations FOR EACH ROW EXECUTE FUNCTION private.guard_invitation_status();
CREATE TRIGGER invitations_check_timezone BEFORE INSERT OR UPDATE OF event_timezone
  ON public.invitations FOR EACH ROW EXECUTE FUNCTION private.check_event_timezone();

ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.owners, public.invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.owners, public.invitations TO authenticated;

CREATE POLICY owners_select_own ON public.owners
  FOR SELECT TO authenticated
  USING (auth_user_id = (SELECT auth.uid()));

CREATE POLICY invitations_select_own ON public.invitations
  FOR SELECT TO authenticated
  USING (
    owner_id IN (
      SELECT o.id FROM public.owners AS o WHERE o.auth_user_id = (SELECT auth.uid())
    )
  );
