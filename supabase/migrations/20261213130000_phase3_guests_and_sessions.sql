-- Phase 3: Guest accounts and Guest sessions.
-- Decisions used here (Owner, 2026-12-13, see docs/decisions/ARCHITECTURE_DECISIONS.md ADR-014):
--   * A Guest has a name and a password set by the Owner for that Guest.
--   * Guest names may repeat within one Invitation. Same name plus same password is rejected by the
--     Edge Function that creates or changes a Guest, not by a database index.
--   * Guest sessions last 30 days.
--   * Only the Owner changes a Guest password.
-- Not decided here (kept out on purpose): normalized_name (ADR-OQ-06), deleted-name reuse
-- (ADR-OQ-01), session storage (ADR-OQ-03), and lockout threshold (ADR-OQ-13). The password hash
-- algorithm, which is Argon2id (ADR-P01, confirmed by the Owner; Deno compatibility still pending).
-- password_hash stores the Edge Function's Argon2id output.
-- Guests have no database role. Every Guest request goes through an Edge Function, which uses the
-- service role. Clients get no direct access, so RLS is on and no policy is granted.

CREATE TABLE public.guests (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id    uuid NOT NULL REFERENCES public.invitations (id),
  name             text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  password_hash    text NOT NULL CHECK (char_length(password_hash) > 0),
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked', 'deleted')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (invitation_id, id)
);

CREATE INDEX guests_invitation_id_idx ON public.guests (invitation_id);

CREATE TRIGGER guests_set_updated_at BEFORE UPDATE ON public.guests
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.guest_sessions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id  uuid NOT NULL,
  guest_id       uuid NOT NULL,
  token_hash     text NOT NULL UNIQUE CHECK (char_length(token_hash) > 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  revoked_at     timestamptz,
  CHECK (expires_at > created_at),
  FOREIGN KEY (invitation_id, guest_id) REFERENCES public.guests (invitation_id, id)
);

CREATE INDEX guest_sessions_guest_id_idx ON public.guest_sessions (guest_id);

ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.guests, public.guest_sessions FROM PUBLIC, anon, authenticated;
