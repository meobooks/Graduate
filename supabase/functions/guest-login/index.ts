// POST { invitationId, name, password } -> { token, expiresAt }
// Guests have no Supabase Auth account. The response is generic on purpose: a wrong name, a wrong
// password, a locked or deleted Guest, or an invitation that does not allow login all look the same.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { newSessionToken, sha256Hex, verifyPassword } from '../_shared/guest-crypto.ts';
import { fail, json } from '../_shared/http.ts';

const SESSION_DAYS = 30; // ADR-014
const LOGIN_STATUSES = ['published', 'keepsake']; // Login is offered in these statuses only (access.ts).

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail(405, 'invalid_input');

  let body: { invitationId?: unknown; name?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'invalid_input');
  }
  const invitationId = typeof body.invitationId === 'string' ? body.invitationId : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!invitationId || !name || !password || password.length > 200) return fail(400, 'invalid_input');

  const { data: invitation, error: invError } = await admin
    .from('invitations')
    .select('id, status')
    .eq('id', invitationId)
    .maybeSingle();
  if (invError) return fail(500, 'server_error');
  if (!invitation || !LOGIN_STATUSES.includes(invitation.status)) {
    return fail(401, 'invalid_credentials');
  }

  // Several Guests may share a name. Only the one whose password matches may sign in.
  const { data: candidates, error: gError } = await admin
    .from('guests')
    .select('id, password_hash, status')
    .eq('invitation_id', invitationId)
    .eq('name', name)
    .eq('status', 'active');
  if (gError) return fail(500, 'server_error');

  let guestId: string | null = null;
  for (const guest of candidates ?? []) {
    if (await verifyPassword(password, guest.password_hash)) {
      guestId = guest.id;
      break;
    }
  }
  if (!guestId) return fail(401, 'invalid_credentials');

  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const { error: sError } = await admin.from('guest_sessions').insert({
    invitation_id: invitationId,
    guest_id: guestId,
    token_hash: await sha256Hex(token),
    expires_at: expiresAt.toISOString(),
  });
  if (sError) return fail(500, 'server_error');

  return json(200, { token, expiresAt: expiresAt.toISOString() });
});
