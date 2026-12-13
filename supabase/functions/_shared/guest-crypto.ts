// Password hashing and session tokens for Guests. Decisions: ADR-P01 (Argon2id, confirmed) and
// ADR-P06 (session tokens stored as SHA-256 hashes, confirmed).
import { argon2id, argon2Verify } from 'npm:hash-wasm@4.13.0';

// Parameters checked locally in Deno (see ADR-P01). Re-check on the Supabase Edge Runtime before release.
const ARGON2 = { parallelism: 1, iterations: 3, memorySize: 65536, hashLength: 32 } as const;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return argon2id({ password, salt, ...ARGON2, outputType: 'encoded' });
}

export function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  return argon2Verify({ password, hash: encodedHash });
}

/** A random session token, returned once to the Guest. Only its hash is stored. */
export function newSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
