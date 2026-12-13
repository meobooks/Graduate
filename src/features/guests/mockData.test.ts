import { beforeEach, describe, expect, it } from 'vitest';
import { createGuest, fetchGuests, GuestError, resetGuestsForTests } from './mockData.ts';

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (error) {
    return error instanceof GuestError ? error.code : 'unknown';
  }
};

describe('Guest creation rules (mock of create-guest)', () => {
  beforeEach(() => resetGuestsForTests());

  it('creates a Guest and lists it without any password', async () => {
    const created = await createGuest('demo', '  Lan  ', 'bi-mat-1');
    expect(created.name).toBe('Lan');
    const list = await fetchGuests('demo');
    expect(list.map((guest) => guest.name)).toContain('Lan');
    expect(JSON.stringify(list)).not.toContain('bi-mat-1');
  });

  it('allows a repeated name when the password differs', async () => {
    await createGuest('demo', 'Minh', 'mat-khau-a');
    await expect(createGuest('demo', 'Minh', 'mat-khau-b')).resolves.toMatchObject({
      name: 'Minh',
    });
  });

  it('rejects the same name with the same password in the same invitation', async () => {
    await createGuest('demo', 'Minh', 'mat-khau-a');
    expect(await codeOf(createGuest('demo', 'Minh', 'mat-khau-a'))).toBe('duplicate');
  });

  it('does not treat the same credentials in another invitation as a duplicate', async () => {
    await createGuest('demo', 'Minh', 'mat-khau-a');
    await expect(createGuest('demo-guest-own', 'Minh', 'mat-khau-a')).resolves.toBeTruthy();
  });

  it('rejects an empty name or password', async () => {
    expect(await codeOf(createGuest('demo', '   ', 'x'))).toBe('invalid');
    expect(await codeOf(createGuest('demo', 'Minh', ''))).toBe('invalid');
  });

  it('reports a network error when asked to fail', async () => {
    expect(await codeOf(createGuest('demo', 'Minh', 'x', { fail: true }))).toBe('network');
  });
});
