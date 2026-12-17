import { describe, expect, it } from 'vitest';
import { createRefreshToken, hashRefreshToken } from '../../src/lib/tokens.js';

describe('refresh tokens', () => {
  it('creates an opaque token and stores only its hash', () => {
    const { token, tokenHash } = createRefreshToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenHash).toBe(hashRefreshToken(token));
    expect(tokenHash).not.toContain(token);
  });

  it('never repeats a token', () => {
    const first = createRefreshToken();
    const second = createRefreshToken();
    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).not.toBe(second.tokenHash);
  });

  it('hashes deterministically', () => {
    const { token } = createRefreshToken();
    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
  });
});
