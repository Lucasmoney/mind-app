import argon2 from 'argon2';

/**
 * Password hashing with Argon2id (the prebuilt binary works on Windows).
 * The API never stores or logs the plaintext password.
 */

const HASH_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456, // 19 MiB, the OWASP-recommended minimum for Argon2id
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, HASH_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    // Malformed hash in the database must read as "wrong password", not a 500.
    return false;
  }
}
