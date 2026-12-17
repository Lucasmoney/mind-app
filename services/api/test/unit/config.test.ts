import { describe, expect, it } from 'vitest';
import { ConfigError, DEFAULT_MODELS, loadConfig } from '../../src/config.js';
import { createAiProvider, resolveProviderSettings } from '../../src/providers/ai/index.js';

const base = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(48),
};

describe('loadConfig', () => {
  it('parses a minimal environment', () => {
    const config = loadConfig(base);
    expect(config.port).toBe(3000);
    expect(config.nodeEnv).toBe('development');
    expect(config.ai).toEqual({});
    expect(config.youtube).toEqual({});
  });

  it('fails loudly when DATABASE_URL is missing', () => {
    expect(() => loadConfig({ JWT_ACCESS_SECRET: base.JWT_ACCESS_SECRET })).toThrowError(ConfigError);
  });

  it('rejects a short JWT secret', () => {
    expect(() => loadConfig({ ...base, JWT_ACCESS_SECRET: 'short' })).toThrowError(ConfigError);
  });

  it('treats empty strings as not configured', () => {
    const config = loadConfig({ ...base, OPENAI_API_KEY: '  ', YOUTUBE_API_KEY: '' });
    expect(config.ai.openai).toBeUndefined();
    expect(config.youtube.apiKey).toBeUndefined();
  });

  it('gives GOOGLE_API_KEY precedence over GEMINI_API_KEY', () => {
    const config = loadConfig({ ...base, GEMINI_API_KEY: 'gemini-key', GOOGLE_API_KEY: 'google-key' });
    expect(config.ai.gemini?.apiKey).toBe('google-key');
  });
});

describe('AI provider resolution (no key → no provider)', () => {
  it('returns null when nothing is configured', () => {
    expect(resolveProviderSettings({})).toBeNull();
    expect(createAiProvider({})).toBeNull();
  });

  it('returns null when the forced provider has no key', () => {
    expect(resolveProviderSettings({ forcedProvider: 'anthropic', openai: { apiKey: 'k', model: 'm' } })).toBeNull();
  });

  it('picks openai first when several are configured', () => {
    const resolved = resolveProviderSettings({
      openai: { apiKey: 'o', model: 'model-o' },
      anthropic: { apiKey: 'a', model: 'model-a' },
    });
    expect(resolved?.provider).toBe('openai');
    expect(resolved?.apiKey).toBe('o');
  });

  it('honours a forced provider that has a key', () => {
    const resolved = resolveProviderSettings({
      forcedProvider: 'gemini',
      openai: { apiKey: 'o', model: 'model-o' },
      gemini: { apiKey: 'g', model: 'model-g' },
    });
    expect(resolved).toMatchObject({ provider: 'gemini', apiKey: 'g', model: 'model-g' });
  });

  it('maps the openai_compatible alias to the openai settings', () => {
    const resolved = resolveProviderSettings({
      forcedProvider: 'openai_compatible',
      openai: { apiKey: 'o', model: 'm', baseUrl: 'https://gateway.test/v1' },
    });
    expect(resolved).toMatchObject({ provider: 'openai_compatible', baseUrl: 'https://gateway.test/v1' });
  });

  it('exposes conservative default model names', () => {
    expect(DEFAULT_MODELS.openai).toBeTruthy();
    expect(DEFAULT_MODELS.anthropic).toBeTruthy();
    expect(DEFAULT_MODELS.gemini).toBeTruthy();
  });
});
