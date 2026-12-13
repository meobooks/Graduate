import { hashPassword, newSessionToken, sha256Hex, verifyPassword } from './guest-crypto.ts';

const check = (ok: boolean, message: string) => {
  if (!ok) throw new Error(message);
};

Deno.test('password hash verifies only the right password', async () => {
  const hash = await hashPassword('mat-khau-123');
  check(hash.startsWith('$argon2id$'), 'hash should be Argon2id');
  check((await verifyPassword('mat-khau-123', hash)) === true, 'right password should verify');
  check((await verifyPassword('mat-khau-124', hash)) === false, 'wrong password should not verify');
});

Deno.test('the same password hashes differently each time (random salt)', async () => {
  check((await hashPassword('x')) !== (await hashPassword('x')), 'salts should differ');
});

Deno.test('session tokens are unique and URL-safe', () => {
  const a = newSessionToken();
  check(a !== newSessionToken(), 'tokens should differ');
  check(/^[A-Za-z0-9_-]{43}$/.test(a), 'token should be 43 URL-safe characters');
});

Deno.test('sha256 hex matches a known vector', async () => {
  check(
    (await sha256Hex('abc')) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'sha256("abc") mismatch',
  );
});
