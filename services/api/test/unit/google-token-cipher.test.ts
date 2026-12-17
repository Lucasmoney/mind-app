import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createTokenCipher, TokenCipherError } from '../../src/modules/google/token-cipher.js';

const KEY = randomBytes(32).toString('hex');
const TOKEN = 'ya29.a0AfH6SMB-secret-access-token-value';

describe('Google token cipher (AES-256-GCM)', () => {
  it('faz roundtrip de access e refresh tokens', () => {
    const cipher = createTokenCipher(KEY);
    for (const token of [TOKEN, '1//refresh-token-value', '']) {
      expect(cipher.decrypt(cipher.encrypt(token))).toBe(token);
    }
  });

  it('nunca guarda o token em texto puro no ciphertext', () => {
    const cipher = createTokenCipher(KEY);
    const encrypted = cipher.encrypt(TOKEN);
    expect(encrypted).not.toContain(TOKEN);
    expect(encrypted).not.toContain('ya29');
    expect(encrypted.startsWith('v1:')).toBe(true);
    // v1 : iv : tag : ciphertext
    expect(encrypted.split(':')).toHaveLength(4);
  });

  it('usa IV aleatório por registro (mesmo token, ciphertexts diferentes)', () => {
    const cipher = createTokenCipher(KEY);
    const first = cipher.encrypt(TOKEN);
    const second = cipher.encrypt(TOKEN);
    expect(first).not.toBe(second);
    expect(cipher.decrypt(first)).toBe(TOKEN);
    expect(cipher.decrypt(second)).toBe(TOKEN);
  });

  it('rejeita payload adulterado (auth tag do GCM)', () => {
    const cipher = createTokenCipher(KEY);
    const parts = cipher.encrypt(TOKEN).split(':');
    const ciphertext = parts[3] ?? '';
    const tampered = [parts[0], parts[1], parts[2], Buffer.from('outro valor').toString('base64')].join(':');
    expect(ciphertext).not.toBe('');
    expect(() => cipher.decrypt(tampered)).toThrow(TokenCipherError);
  });

  it('rejeita a chave errada', () => {
    const encrypted = createTokenCipher(KEY).encrypt(TOKEN);
    const other = createTokenCipher(randomBytes(32).toString('hex'));
    expect(() => other.decrypt(encrypted)).toThrow(TokenCipherError);
  });

  it('rejeita formato desconhecido ou versão futura', () => {
    const cipher = createTokenCipher(KEY);
    expect(() => cipher.decrypt('plain-token')).toThrow(TokenCipherError);
    expect(() => cipher.decrypt('v2:a:b:c')).toThrow(TokenCipherError);
  });

  it('rejeita chave que não tem 32 bytes em hex', () => {
    expect(() => createTokenCipher('abc')).toThrow(TokenCipherError);
    expect(() => createTokenCipher('z'.repeat(64))).toThrow(TokenCipherError);
  });

  it('sem chave reporta não configurado e nunca criptografa', () => {
    const cipher = createTokenCipher(undefined);
    expect(cipher.isConfigured()).toBe(false);
    expect(() => cipher.encrypt(TOKEN)).toThrow(TokenCipherError);
    expect(() => cipher.decrypt('v1:a:b:c')).toThrow(TokenCipherError);
  });
});
