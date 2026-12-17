import { describe, expect, it } from 'vitest';
import { completionFor } from '../../src/modules/progress/progress.service.js';

describe('completionFor', () => {
  it('marks 90% as completed', () => {
    expect(completionFor(540, 600)).toEqual({ position: 540, completed: true });
  });

  it('does not mark 89% as completed', () => {
    expect(completionFor(534, 600).completed).toBe(false);
  });

  it('clamps a position beyond the duration', () => {
    expect(completionFor(700, 600)).toEqual({ position: 600, completed: true });
  });

  it('never completes a video of unknown duration', () => {
    expect(completionFor(100, 0).completed).toBe(false);
  });
});
