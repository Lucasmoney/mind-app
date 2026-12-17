import { createHash, randomBytes, randomUUID } from 'node:crypto';

/**
 * Refresh-token helpers.
 *
 * The raw token only ever exists in the response to the client. The database
 * stores a SHA-256 hash, so a leaked database dump cannot be replayed as a
 * session. Tokens rotate: every refresh revokes the old row and issues a new
 * one in the same family. Reuse of a revoked token revokes the whole family.
 */

export interface RefreshTokenPair {
  token: string;
  tokenHash: string;
}

export function createRefreshToken(): RefreshTokenPair {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashRefreshToken(token) };
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function newRefreshFamilyId(): string {
  return randomUUID();
}
