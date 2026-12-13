import { describe, expect, it } from 'vitest';
import { fetchRsvp, MockRsvpError, submitRsvp } from './mockData.ts';
import { rsvpChoiceSchema, rsvpChoices, rsvpLabels } from './schema.ts';

describe('rsvp schema', () => {
  it('has exactly the three options from the product spec', () => {
    expect([...rsvpChoices]).toEqual(['attending', 'not_attending', 'maybe']);
    expect(rsvpLabels).toEqual({
      attending: 'Mình sẽ đến',
      not_attending: 'Mình không đến được',
      maybe: 'Mình chưa chắc',
    });
  });

  it('rejects any other option', () => {
    expect(rsvpChoiceSchema.safeParse('pending').success).toBe(false);
  });
});

describe('mock RSVP store', () => {
  it('returns null before the Guest has responded', async () => {
    expect(await fetchRsvp('rsvp-empty')).toBeNull();
  });

  it('saves a response and returns it on the next fetch', async () => {
    const saved = await submitRsvp('rsvp-save', 'attending');
    expect(saved).toMatchObject({ invitationId: 'rsvp-save', choice: 'attending' });
    expect((await fetchRsvp('rsvp-save'))?.choice).toBe('attending');
  });

  it('keeps one current response: a change replaces the earlier choice', async () => {
    await submitRsvp('rsvp-change', 'attending');
    await submitRsvp('rsvp-change', 'not_attending');
    await submitRsvp('rsvp-change', 'maybe');
    expect((await fetchRsvp('rsvp-change'))?.choice).toBe('maybe');
  });

  it('a failed submission throws and leaves the earlier response unchanged', async () => {
    await submitRsvp('rsvp-fail', 'attending');
    await expect(submitRsvp('rsvp-fail', 'maybe', { fail: true })).rejects.toBeInstanceOf(
      MockRsvpError,
    );
    expect((await fetchRsvp('rsvp-fail'))?.choice).toBe('attending');
  });
});
