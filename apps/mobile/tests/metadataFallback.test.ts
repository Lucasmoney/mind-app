import { describe, expect, it } from 'vitest';
import {
  METADATA_LIMITATION_WARNING,
  localMetadataApplyToday,
  localMetadataExplain,
  localMetadataMindMap,
  localMetadataSummary,
  parseDescriptionChapters,
  type AiVideoContext,
} from '@/features/ai/metadataFallback';

const RICH_VIDEO: AiVideoContext = {
  id: 'yt-learn12345',
  title: 'Como estudar com recuperação ativa e repetição espaçada',
  channelName: 'Ciência Todo Dia',
  durationSeconds: 4100,
  description: [
    'Neste vídeo explicamos como transformar leitura passiva em memória duradoura usando evidências da psicologia cognitiva.',
    'A recuperação ativa fortalece as conexões neurais quando você tenta lembrar sem consultar o material.',
    '',
    'Capítulos:',
    '00:00 Introdução ao aprendizado ativo',
    '05:30 - Recuperação ativa na prática',
    '[12:15] Repetição espaçada e curva do esquecimento',
    '1:05:20 Aplicação diária em blocos de 15 minutos',
    '',
    'Referências em https://example.com/estudo',
    '99:88 Linha com timestamp inválido',
  ].join('\n'),
};

describe('metadataFallback & parseDescriptionChapters', () => {
  it('parses official description chapters across MM:SS and H:MM:SS formats', () => {
    const chapters = parseDescriptionChapters(RICH_VIDEO.description);
    expect(chapters).toEqual([
      { seconds: 0, title: 'Introdução ao aprendizado ativo', rawTimestamp: '00:00' },
      { seconds: 330, title: 'Recuperação ativa na prática', rawTimestamp: '05:30' },
      { seconds: 735, title: 'Repetição espaçada e curva do esquecimento', rawTimestamp: '12:15' },
      { seconds: 3920, title: 'Aplicação diária em blocos de 15 minutos', rawTimestamp: '1:05:20' },
    ]);
  });

  it('builds a transparent Summary enriched with description chapters and timestamps', () => {
    const summary = localMetadataSummary(RICH_VIDEO, 'detailed');
    expect(summary.centralIdea).toBe(RICH_VIDEO.title);
    expect(summary.overview).toContain(METADATA_LIMITATION_WARNING);
    expect(summary.overview).toContain('4 capítulos');
    expect(summary.timestamps).toHaveLength(4);
    expect(summary.timestamps[1]).toEqual({ seconds: 330, label: 'Recuperação ativa na prática' });
    expect(summary.keyPoints.some((point) => point.includes('Recuperação ativa'))).toBe(true);
    expect(summary.concepts.length).toBeGreaterThan(0);
  });

  it('builds a MindMap with real branches derived from description chapters', () => {
    const map = localMetadataMindMap(RICH_VIDEO);
    expect(map.title).toContain('Mapa preliminar');
    const root = map.nodes.find((node) => node.id === 'root');
    expect(root).toBeDefined();
    const chapterBranches = map.nodes.filter((node) => node.parentId === 'root' && node.id.startsWith('ch-'));
    expect(chapterBranches).toHaveLength(4);
    expect(chapterBranches[0]?.label).toContain('00:00');
    expect(chapterBranches[3]?.label).toContain('1:05:20');
  });

  it('explains concepts using chapters and description with timestamps and honest notice', () => {
    const found = localMetadataExplain(RICH_VIDEO, 'recuperação ativa', 'simple');
    expect(found.answer).toContain(METADATA_LIMITATION_WARNING);
    expect(found.answer).toContain('05:30');
    expect(found.references).toEqual([{ seconds: 330, label: 'Recuperação ativa na prática' }]);

    const missing = localMetadataExplain(RICH_VIDEO, 'termodinâmica', 'simple');
    expect(missing.answer).toContain(METADATA_LIMITATION_WARNING);
    expect(missing.answer).toContain('não aparece explicitamente');
    expect(missing.references).toEqual([]);
  });

  it('generates ApplyToday suggestions grounded in official chapters', () => {
    const plan = localMetadataApplyToday(RICH_VIDEO);
    expect(plan.videoId).toBe(RICH_VIDEO.id);
    expect(plan.headline).toContain('capítulos');
    expect(plan.suggestions.length).toBeGreaterThanOrEqual(3);
    expect(plan.suggestions.some((item) => item.title.includes('00:00'))).toBe(true);
    expect(plan.suggestions.every((item) => item.minutes > 0)).toBe(true);
  });
});
