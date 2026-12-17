/**
 * Ownership guard used by services when a repository hands back a row that may
 * belong to someone else. Repositories always filter by `userId` as well; this
 * is the second line of defence and turns a mismatch into a 404 (never a 403,
 * which would confirm that the id exists).
 */

import { notFound } from './errors.js';

export interface Owned {
  userId: string;
}

export function requireOwned<T extends Owned>(
  row: T | null | undefined,
  userId: string,
  resource = 'Recurso',
): T {
  if (!row || row.userId !== userId) throw notFound(resource);
  return row;
}
