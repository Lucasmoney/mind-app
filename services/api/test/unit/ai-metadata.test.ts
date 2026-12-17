import { describe, expect, it } from 'vitest';
import { summaryMetadataPrompt } from '../../src/modules/ai/ai.prompts.js';

describe('metadata-only AI prompt', () => {
  it('states the limitation and forbids timestamps it cannot ground', () => {
    const prompt = summaryMetadataPrompt('short', {
      title: 'Nietzsche e o niilismo',
      channelName: 'Canal Pense',
      description: 'Uma introdução ao pensamento de Nietzsche.',
      durationSeconds: 1200,
    });
    expect(prompt).toMatch(/NÃO há transcrição/);
    expect(prompt).toMatch(/NÃO cite timestamps/);
    expect(prompt).toContain('Título: Nietzsche e o niilismo');
    expect(prompt).toContain('Canal: Canal Pense');
    expect(prompt).not.toContain('Transcrição do vídeo');
  });

  it('never pretends the description is a transcript', () => {
    const prompt = summaryMetadataPrompt('detailed', {
      title: 'Título',
      channelName: 'Canal',
      description: 'Descrição oficial.',
    });
    expect(prompt).toMatch(/analise SOMENTE o título, o canal e a descrição/i);
    expect(prompt).toMatch(/visão geral deve começar dizendo/i);
  });
});
