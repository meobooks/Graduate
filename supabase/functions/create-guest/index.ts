// POST (Authorization: Bearer <Owner JWT>) { invitationId, name, password } -> 201 { guestId }
// Only the Owner of the invitation may create a Guest. The same name with the same password is
// rejected (ADR-014). Names may repeat when the passwords differ.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { hashPassword, verifyPassword } from '../_shared/guest-crypto.ts';
import { fail, json } from '../_shared/http.ts';

const NAME_MAX = 100; // matches guests.name check in the Phase 3 migration
const PASSWORD_MAX = 200;

const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail(405, 'invalid_input');
  const authHeader = req.headers.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return fail(401, 'unauthorized');

  let body: { invitationId?: unknown; name?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'invalid_input');
  }
  const invitationId = typeof body.invitationId === 'string' ? body.invitationId : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!invitationId || !name || name.length > NAME_MAX || !password || password.length > PASSWORD_MAX) {
    return fail(400, 'invalid_input');
  }

  // Identify the caller with their own JWT, so RLS and the owners table decide who they are.
  const asOwner = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await asOwner.auth.getUser();
  if (userError || !userData.user) return fail(401, 'unauthorized');

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // The invitation must belong to this Owner.
  const { data: owned, error: ownError } = await admin
    .from('invitations')
    .select('id, owners!inner(auth_user_id)')
    .eq('id', invitationId)
    .eq('owners.auth_user_id', userData.user.id)
    .maybeSingle();
  if (ownError) return fail(500, 'server_error');
  if (!owned) return fail(404, 'not_found');

  // Same name and same password is not allowed. Check every existing Guest with this name.
  const { data: sameName, error: nError } = await admin
    .from('guests')
    .select('password_hash')
    .eq('invitation_id', invitationId)
    .eq('name', name)
    .neq('status', 'deleted');
  if (nError) return fail(500, 'server_error');
  for (const guest of sameName ?? []) {
    if (await verifyPassword(password, guest.password_hash)) {
      return fail(409, 'duplicate_credentials');
    }
  }

  const { data: created, error: cError } = await admin
    .from('guests')
    .insert({ invitation_id: invitationId, name, password_hash: await hashPassword(password) })
    .select('id')
    .single();
  if (cError || !created) return fail(500, 'server_error');

  return json(201, { guestId: created.id });
});
