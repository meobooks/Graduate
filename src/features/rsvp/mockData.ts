import { rsvpResponseSchema, type RsvpChoice, type RsvpResponse } from './schema.ts';

// PROTOTYPE PREVIEW ONLY. Responses are held in memory in the browser. They are not connected
// to Supabase or any backend, and a reload starts again with no responses.
// One mock Guest per Invitation, so each Invitation keeps a single current response.
const responses = new Map<string, RsvpResponse>();

const MOCK_LATENCY_MS = 400;

export class MockRsvpError extends Error {
  constructor() {
    super('Mock RSVP submission failed');
    this.name = 'MockRsvpError';
  }
}

export async function fetchRsvp(invitationId: string): Promise<RsvpResponse | null> {
  const current = responses.get(invitationId);
  return current ? rsvpResponseSchema.parse(current) : null;
}

/** Saves the current response, replacing any earlier one. `fail` simulates a server error. */
export async function submitRsvp(
  invitationId: string,
  choice: RsvpChoice,
  { fail = false }: { fail?: boolean } = {},
): Promise<RsvpResponse> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  if (fail) throw new MockRsvpError();
  const saved = rsvpResponseSchema.parse({
    invitationId,
    choice,
    updatedAt: new Date().toISOString(),
  });
  responses.set(invitationId, saved);
  return saved;
}
