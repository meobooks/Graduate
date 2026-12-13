import { guestSchema, GUEST_NAME_MAX, GUEST_PASSWORD_MAX, type Guest } from './schema.ts';

// PROTOTYPE PREVIEW ONLY. Guests are held in memory in the browser, with no Supabase call.
// The real rule runs in the create-guest Edge Function: a name may repeat, but the same name with
// the same password is rejected (ADR-014). Passwords are kept here only so the mock can apply that
// rule. They are never shown and never leave the browser.

const MOCK_LATENCY_MS = 400;

export type GuestErrorCode = 'invalid' | 'duplicate' | 'network';

export class GuestError extends Error {
  constructor(readonly code: GuestErrorCode) {
    super(`Guest error: ${code}`);
    this.name = 'GuestError';
  }
}

interface MockGuest extends Guest {
  password: string;
}

const seed: MockGuest[] = [
  {
    id: 'demo-guest-1',
    invitationId: 'demo',
    name: 'Khách mẫu 1',
    password: 'mau-1',
    status: 'active',
    createdAt: '2026-12-10T09:00:00.000Z',
  },
  {
    id: 'demo-guest-2',
    invitationId: 'demo',
    name: 'Khách mẫu 2',
    password: 'mau-2',
    status: 'active',
    createdAt: '2026-12-11T09:00:00.000Z',
  },
];

let store: MockGuest[] = seed.map((guest) => ({ ...guest }));
let sequence = 0;

const latency = () => new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));

const toPublic = ({ password: _password, ...guest }: MockGuest): Guest => guestSchema.parse(guest);

export async function fetchGuests(invitationId: string): Promise<Guest[]> {
  await latency();
  return store
    .filter((guest) => guest.invitationId === invitationId && guest.status !== 'deleted')
    .map(toPublic);
}

/** Mock of create-guest. `fail` makes the mock return a network error, to preview the error state. */
export async function createGuest(
  invitationId: string,
  name: string,
  password: string,
  options: { fail?: boolean } = {},
): Promise<Guest> {
  await latency();
  if (options.fail) throw new GuestError('network');

  const trimmed = name.trim();
  if (
    !trimmed ||
    trimmed.length > GUEST_NAME_MAX ||
    !password ||
    password.length > GUEST_PASSWORD_MAX
  ) {
    throw new GuestError('invalid');
  }

  const duplicate = store.some(
    (guest) =>
      guest.invitationId === invitationId &&
      guest.status !== 'deleted' &&
      guest.name === trimmed &&
      guest.password === password,
  );
  if (duplicate) throw new GuestError('duplicate');

  sequence += 1;
  const created: MockGuest = {
    id: `mock-guest-${sequence}`,
    invitationId,
    name: trimmed,
    password,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  store = [...store, created];
  return toPublic(created);
}

/** Test helper: restore the seed data. */
export function resetGuestsForTests() {
  store = seed.map((guest) => ({ ...guest }));
  sequence = 0;
}
