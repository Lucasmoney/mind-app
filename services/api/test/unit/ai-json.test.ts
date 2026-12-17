import { describe, expect, it } from 'vitest';
import { extractJson } from '../../src/modules/ai/ai.service.js';

describe('extractJson (untrusted model output)', () => {
  it('parses a plain JSON object', () => {
    expect(extractJson('{"answer":"oi"}')).toEqual({ answer: 'oi' });
  });

  it('strips markdown fences', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('finds the object inside surrounding prose', () => {
    expect(extractJson('Claro! Aqui está: {"a":[1,2]} Espero ter ajudado.')).toEqual({ a: [1, 2] });
  });

  it('returns null instead of throwing on invalid JSON', () => {
    expect(extractJson('não tem json aqui')).toBeNull();
    expect(extractJson('{quebrado')).toBeNull();
    expect(extractJson('')).toBeNull();
  });
});
