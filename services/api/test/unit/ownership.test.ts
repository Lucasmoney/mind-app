import { describe, expect, it } from 'vitest';
import { requireOwned } from '../../src/lib/ownership.js';

describe('requireOwned', () => {
  it('returns the row when it belongs to the user', () => {
    const row = { id: 'n1', userId: 'user-a', title: 'nota' };
    expect(requireOwned(row, 'user-a')).toBe(row);
  });

  it('throws 404 (not 403) when the row belongs to someone else', () => {
    expect(() => requireOwned({ id: 'n1', userId: 'user-b' }, 'user-a', 'Anotação')).toThrowError(
      expect.objectContaining({ statusCode: 404, code: 'not_found' }),
    );
  });

  it('throws 404 when the row does not exist', () => {
    expect(() => requireOwned(null, 'user-a')).toThrowError(
      expect.objectContaining({ statusCode: 404 }),
    );
  });
});
