import type { ZodType } from 'zod';
import { validationError } from './errors.js';

/** Validate untrusted input with Zod and fail with a 400 that names each field. */
export function parseWith<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw validationError(
      result.error.issues.map((issue) => ({
        path: issue.path.join('.') || '(root)',
        message: issue.message,
      })),
    );
  }
  return result.data;
}
