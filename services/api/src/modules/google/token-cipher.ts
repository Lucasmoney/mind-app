import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM envelope for Google tokens.
 *
 * Google access/refresh tokens are bearer credentials: the database must never
 * hold them in plaintext. Each record gets a fresh random IV and the GCM auth
 * tag is stored with the ciphertext, in a versioned format:
 *
 *     v1:<iv base64>:<auth tag base64>:<ciphertext base64>
 *
 * The key is 32 bytes in hex (64 chars) from GOOGLE_TOKEN_ENCRYPTION_KEY and
 * lives only in the server environment. Without it the integration reports
 * itself as not configured instead of storing anything.
 */

const VERSION = 'v1';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_HEX_PATTERN = /^[0-9a-fA-F]{64}$/;

export class TokenCipherError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokenCipherError';
  }
}

export interface TokenCipher {
  isConfigured(): boolean;
  /** Encrypts a token. Throws TokenCipherError when no key is configured. */
  encrypt(plaintext: string): string;
  /** Decrypts a value produced by encrypt(). Throws TokenCipherError when the key is missing or the payload was tampered with. */
  decrypt(payload: string): string;
}

function parseKey(keyHex: string | undefined): Buffer | undefined {
  if (!keyHex) return undefined;
  const normalized = keyHex.trim();
  if (!KEY_HEX_PATTERN.test(normalized)) {
    throw new TokenCipherError('GOOGLE_TOKEN_ENCRYPTION_KEY precisa ter 64 caracteres hex (32 bytes).');
  }
  return Buffer.from(normalized, 'hex');
}

export function createTokenCipher(keyHex?: string): TokenCipher {
  const key = parseKey(keyHex);

  return {
    isConfigured: () => Boolean(key),

    encrypt(plaintext: string): string {
      if (!key) throw new TokenCipherError('GOOGLE_TOKEN_ENCRYPTION_KEY ausente.');
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv(ALGORITHM, key, iv);
      const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      return [VERSION, iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join(':');
    },

    decrypt(payload: string): string {
      if (!key) throw new TokenCipherError('GOOGLE_TOKEN_ENCRYPTION_KEY ausente.');
      const parts = payload.split(':');
      const version = parts[0];
      const iv = parts[1];
      const tag = parts[2];
      const ciphertext = parts[3];
      if (version !== VERSION || !iv || !tag || ciphertext === undefined) {
        throw new TokenCipherError('Token criptografado em formato inválido.');
      }
      try {
        const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64'));
        decipher.setAuthTag(Buffer.from(tag, 'base64'));
        return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString(
          'utf8',
        );
      } catch {
        // Wrong key or tampered payload: never echo the ciphertext in the error.
        throw new TokenCipherError('Não foi possível descriptografar o token do Google.');
      }
    },
  };
}
