import { describe, expect, it, vi } from 'vitest';
import { summaryMetadataPrompt } from '../../src/modules/ai/ai.prompts.js';
import { createAiService } from '../../src/modules/ai/ai.service.js';
import type { AiRepository } from '../../src/modules/ai/ai.repository.js';
import { createTranscriptService } from '../../src/modules/transcripts/transcripts.service.js';
import type { TranscriptRepository } from '../../src/modules/transcripts/transcripts.repository.js';
import type { AiCompletionRequest, AiProvider } from '../../src/providers/ai/types.js';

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

function fakeAiRepository(overrides: Partial<AiRepository> = {}): AiRepository {
  return {
    findVideo: vi.fn(async () => ({
      id: 'vid-1',
      youtubeId: 'yt-1',
      title: 'Estoicismo Prático',
      channelId: 'ch-1',
      channelName: 'Filosofia Aberta',
      description: 'Resumo de Marco Aurélio e Epicteto.',
      thumbnailUrl: null,
      durationSeconds: 1500,
      categoryIds: ['philosophy'],
      kind: 'educational',
      publishedAt: new Date('2026-10-01T00:00:00Z'),
      viewCount: 1000,
      likeCount: 50,
      isShort: false,
      isKids: false,
      clickbaitScore: 0,
      language: 'pt',
      isDemo: false,
      createdAt: new Date(),
    })),
    upsertVideoForAi: vi.fn(async (videoId, meta) => ({
      id: videoId,
      youtubeId: videoId.startsWith('yt-') ? videoId.slice(3) : videoId,
      title: meta.title,
      channelId: meta.channelId ?? 'youtube-external',
      channelName: meta.channelName ?? 'YouTube',
      description: meta.description ?? '',
      thumbnailUrl: meta.thumbnailUrl ?? null,
      durationSeconds: meta.durationSeconds ?? 0,
      categoryIds: [],
      kind: 'educational',
      publishedAt: new Date('2026-12-20T00:00:00Z'),
      viewCount: null,
      likeCount: null,
      isShort: false,
      isKids: false,
      clickbaitScore: 0,
      language: meta.language ?? null,
      isDemo: false,
      createdAt: new Date(),
    })),
    findTranscript: vi.fn(async () => null),
    saveSummary: vi.fn(async (data) => ({
      id: 'sum-1',
      ...data,
      createdAt: new Date('2026-12-19T12:00:00Z'),
    })),
    createConversation: vi.fn(async (_u, data) => ({
      id: 'conv-1',
      userId: 'user-1',
      videoId: data.videoId ?? null,
      title: data.title ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
    findConversation: vi.fn(async () => null),
    appendMessage: vi.fn(async () => ({})),
    createMindMap: vi.fn(async (_u: string, data: Parameters<AiRepository['createMindMap']>[1]) => ({
      id: 'mm-1',
      userId: 'user-1',
      videoId: data.videoId ?? null,
      title: data.title,
      source: 'ai',
      edges: data.edges,
      nodes: data.nodes.map((n, index) => ({
        ...n,
        note: n.note ?? null,
        x: null,
        y: null,
        mindMapId: 'mm-1',
        position: index,
      })),
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
    createQuiz: vi.fn(async (_u: string, data: Parameters<AiRepository['createQuiz']>[1]) => ({
      id: 'qz-1',
      userId: 'user-1',
      videoId: data.videoId ?? null,
      title: data.title,
      source: 'ai',
      questions: data.questions.map((q, i) => ({ ...q, id: `q-${i}`, quizId: 'qz-1', position: i })),
      createdAt: new Date(),
    })),
    saveUsage: vi.fn(async () => ({})),
    listUsage: vi.fn(async () => []),
    usageToday: vi.fn(async () => ({
      _count: { _all: 3 },
      _sum: { inputTokens: 1200, outputTokens: 400 },
    })),
    usageByProvider: vi.fn(async () => [
      {
        provider: 'openai',
        model: 'gpt-4o-mini',
        _count: { _all: 3 },
        _sum: { inputTokens: 1200, outputTokens: 400 },
      },
    ]),
    ...overrides,
  } as unknown as AiRepository;
}

describe('ai service metadata fallback, disclosure and providers status', () => {
  it('summary without transcript uses real video metadata and returns metadata_only disclosure', async () => {
    const completeMock = vi.fn(async (_req: AiCompletionRequest) => ({
      text: JSON.stringify({
        centralIdea: 'Introdução ao estoicismo',
        overview: 'Visão geral preliminar.',
        keyPoints: ['Dicotomia do controle'],
        concepts: ['Estoicismo'],
        arguments: [],
        examples: [],
        conclusion: 'Baseado nos metadados.',
        timestamps: [{ seconds: 99, label: 'alucinação que deve ser removida' }],
      }),
      inputTokens: 100,
      outputTokens: 80,
      provider: 'openai' as const,
      model: 'gpt-4o-mini',
    }));
    const provider: AiProvider = { id: 'openai', model: 'gpt-4o-mini', complete: completeMock };
    const service = createAiService({ provider, repository: fakeAiRepository() });

    const res = await service.summary('user-1', { videoId: 'vid-1', mode: 'short', save: true });

    expect(res.sourceBasis).toBe('metadata_only');
    expect(res.limitedAnalysis).toBe(true);
    expect(res.sourceDisclosure).toMatch(/metadados/i);
    expect(res.basedOnTranscript).toBe(false);
    expect(res.content.timestamps).toEqual([]);
    expect(res.content.overview).toMatch(/^Análise limitada/);

    const promptArg = completeMock.mock.calls[0]?.[0].prompt ?? '';
    expect(promptArg).toContain('Estoicismo Prático');
    expect(promptArg).toContain('Filosofia Aberta');
    expect(promptArg).toContain('Resumo de Marco Aurélio e Epicteto.');
    expect(promptArg).toContain('25:00');
  });

  it('summary with transcript returns sourceBasis=transcript and limitedAnalysis=false', async () => {
    const provider: AiProvider = {
      id: 'openai',
      model: 'gpt-4o-mini',
      complete: vi.fn(async () => ({
        text: JSON.stringify({
          centralIdea: 'Ideia central',
          overview: 'Resumo completo.',
          keyPoints: ['Ponto 1'],
          concepts: [],
          arguments: [],
          examples: [],
          conclusion: 'Fim.',
          timestamps: [{ seconds: 10, label: 'Abertura' }],
        }),
        inputTokens: 150,
        outputTokens: 90,
        provider: 'openai' as const,
        model: 'gpt-4o-mini',
      })),
    };
    const service = createAiService({ provider, repository: fakeAiRepository() });

    const res = await service.summary('user-1', {
      videoId: 'vid-1',
      mode: 'short',
      save: false,
      transcript: { segments: [{ startSeconds: 0, endSeconds: 15, text: 'Epicteto ensina o controle interno.' }] },
    });

    expect(res.sourceBasis).toBe('transcript');
    expect(res.limitedAnalysis).toBe(false);
    expect(res.sourceDisclosure).toMatch(/transcrição/i);
    expect(res.content.timestamps).toEqual([{ seconds: 10, label: 'Abertura' }]);
  });

  it('explain, mindMap, quiz, and applyToday fall back honestly to metadata without transcript', async () => {
    const completeMock = vi.fn(async ({ json }: { json?: boolean }) => ({
      text: json
        ? JSON.stringify({
            title: 'Estoicismo (metadados)',
            headline: 'Baseado apenas em título e descrição',
            nodes: [{ id: 'root', label: 'Estoicismo' }, { id: 'n1', label: 'Controle', parentId: 'root' }],
            questions: [
              {
                id: 'q1',
                type: 'true_false',
                prompt: 'O título menciona estoicismo?',
                explanation: 'Baseado apenas nos metadados.',
                timestampSeconds: 42,
                correct: true,
              },
            ],
            suggestions: [{ title: 'Ler Epicteto', detail: '10 minutos de leitura', minutes: 10 }],
          })
        : 'Explicação limitada aos metadados disponíveis.',
      inputTokens: 50,
      outputTokens: 40,
      provider: 'gemini' as const,
      model: 'gemini-2.5-flash',
    }));

    const service = createAiService({
      provider: { id: 'gemini', model: 'gemini-2.5-flash', complete: completeMock },
      repository: fakeAiRepository(),
    });

    const explained = await service.explain('user-1', { videoId: 'vid-1', concept: 'estoicismo', style: 'simple' });
    expect(explained.sourceBasis).toBe('metadata_only');
    expect(explained.limitedAnalysis).toBe(true);

    const map = await service.mindMap('user-1', { videoId: 'vid-1' });
    expect(map.sourceBasis).toBe('metadata_only');
    expect(map.limitedAnalysis).toBe(true);
    expect(map.provider).toBe('gemini');
    expect(map.model).toBe('gemini-2.5-flash');

    const quiz = await service.quiz('user-1', { videoId: 'vid-1' });
    expect(quiz.sourceBasis).toBe('metadata_only');
    expect(quiz.limitedAnalysis).toBe(true);
    expect(quiz.provider).toBe('gemini');
    expect(quiz.model).toBe('gemini-2.5-flash');
    expect(quiz.questions[0]?.timestampSeconds).toBeUndefined();

    const apply = await service.applyToday('user-1', { videoId: 'vid-1' });
    expect(apply.sourceBasis).toBe('metadata_only');
    expect(apply.limitedAnalysis).toBe(true);
    expect(apply.provider).toBe('gemini');
    expect(apply.model).toBe('gemini-2.5-flash');
  });

  it('supports anonymous calls (empty userId) without DB user writes while preserving notes and metadata', async () => {
    const repo = fakeAiRepository();
    const provider: AiProvider = {
      id: 'gemini',
      model: 'gemini-3-flash-preview',
      complete: vi.fn(async () => ({
        text: JSON.stringify({
          centralIdea: 'Tese central',
          overview: 'Síntese estruturada.',
          keyPoints: ['Ponto A'],
          concepts: ['Conceito 1'],
          arguments: ['Argumento 1'],
          examples: ['Exemplo 1'],
          conclusion: 'Conclusão prática.',
          timestamps: [{ seconds: 5, label: 'Início' }],
          title: 'Mapa Estoico',
          nodes: [
            { id: 'root', label: 'Estoicismo', note: 'Visão central sobre controle.' },
            { id: 'n1', label: 'Dicotomia', parentId: 'root', note: 'Separar o que depende de nós.' },
          ],
          headline: 'Ações práticas para hoje',
          suggestions: [{ title: 'Listar preocupações', detail: '**Passo a passo:**\n1. Anote', minutes: 10 }],
        }),
        inputTokens: 80,
        outputTokens: 60,
        provider: 'gemini' as const,
        model: 'gemini-3-flash-preview',
      })),
    };
    const service = createAiService({ provider, repository: repo });

    const sum = await service.summary('', {
      videoId: 'vid-1',
      mode: 'detailed',
      save: true,
      transcript: { segments: [{ startSeconds: 0, endSeconds: 10, text: 'Foque no que está sob seu controle.' }] },
    });
    expect(sum.id).toBeNull();
    expect(sum.provider).toBe('gemini');
    expect(sum.model).toBe('gemini-3-flash-preview');
    expect(sum.sourceBasis).toBe('transcript');

    const map = await service.mindMap('', { videoId: 'vid-1' });
    expect(map.id).toBeTruthy();
    expect(map.provider).toBe('gemini');
    expect(map.model).toBe('gemini-3-flash-preview');
    expect(map.nodes[0]?.note).toBe('Visão central sobre controle.');
    expect(map.nodes[1]?.note).toBe('Separar o que depende de nós.');

    const apply = await service.applyToday('', { videoId: 'vid-1' });
    expect(apply.provider).toBe('gemini');
    expect(apply.model).toBe('gemini-3-flash-preview');

    expect(repo.findTranscript).not.toHaveBeenCalled();
    expect(repo.saveSummary).not.toHaveBeenCalled();
    expect(repo.createMindMap).not.toHaveBeenCalled();
    expect(repo.saveUsage).not.toHaveBeenCalled();
  });

  it('providersStatus returns configured providers, models, and usage with zero keys exposed', async () => {
    const secretOpenAi = 'sk-super-secret-openai-key-123456';
    const secretAnthropic = 'sk-ant-super-secret-anthropic-key-123456';
    const secretGemini = 'AIzaSuperSecretGeminiKey123456';

    const service = createAiService({
      provider: null,
      repository: fakeAiRepository(),
      aiConfig: {
        forcedProvider: 'anthropic',
        openai: { apiKey: secretOpenAi, model: 'gpt-4o-mini', baseUrl: 'https://api.openai.com/v1' },
        anthropic: { apiKey: secretAnthropic, model: 'claude-sonnet-4-5' },
        gemini: { apiKey: secretGemini, model: 'gemini-2.5-flash' },
      },
    });

    const status = await service.providersStatus('user-1');
    const serialized = JSON.stringify(status);

    expect(status.configured).toBe(true);
    expect(status.activeProvider).toEqual({ id: 'anthropic', model: 'claude-sonnet-4-5' });
    expect(status.providers).toHaveLength(3);
    expect(status.usage.today.requests).toBe(3);
    expect(status.usage.byProvider[0]?.provider).toBe('openai');
    expect(serialized).not.toContain(secretOpenAi);
    expect(serialized).not.toContain(secretAnthropic);
    expect(serialized).not.toContain(secretGemini);
    expect(serialized).not.toContain('apiKey');
  });
});

describe('auto-upsert of YouTube videos via videoMeta or official oEmbed', () => {
  function summaryProvider(): AiProvider {
    return {
      id: 'openai',
      model: 'gpt-4o-mini',
      complete: vi.fn(async () => ({
        text: JSON.stringify({
          centralIdea: 'Ideia central do vídeo do YouTube',
          overview: 'Visão geral baseada nos metadados.',
          keyPoints: ['Ponto 1'],
          concepts: ['Conceito 1'],
          arguments: [],
          examples: [],
          conclusion: 'Conclusão.',
          timestamps: [],
        }),
        inputTokens: 100,
        outputTokens: 60,
        provider: 'openai' as const,
        model: 'gpt-4o-mini',
      })),
    };
  }

  it('auto-upserts non-existent yt-abcdefghijk when videoMeta is provided and succeeds', async () => {
    const repo = fakeAiRepository({ findVideo: vi.fn(async () => null) });
    const service = createAiService({ provider: summaryProvider(), repository: repo });

    const res = await service.summary('user-1', {
      videoId: 'yt-abcdefghijk',
      mode: 'short',
      save: true,
      videoMeta: {
        title: 'Aula Real do YouTube',
        channelId: 'UC123456',
        channelName: 'Canal Ciência',
        description: 'Descrição do RSS oficial.',
        durationSeconds: 600,
        thumbnailUrl: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
        language: 'pt',
      },
    });

    expect(repo.upsertVideoForAi).toHaveBeenCalledWith('yt-abcdefghijk', {
      title: 'Aula Real do YouTube',
      channelId: 'UC123456',
      channelName: 'Canal Ciência',
      description: 'Descrição do RSS oficial.',
      durationSeconds: 600,
      thumbnailUrl: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
      language: 'pt',
    });
    expect(res.videoId).toBe('yt-abcdefghijk');
    expect(res.sourceBasis).toBe('metadata_only');
  });

  it('auto-upserts yt-abcdefghijk via official youtube oEmbed when videoMeta is omitted', async () => {
    const repo = fakeAiRepository({ findVideo: vi.fn(async () => null) });
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      expect(String(input)).toBe(
        'https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabcdefghijk&format=json',
      );
      return new Response(
        JSON.stringify({
          title: 'Título via oEmbed',
          author_name: 'Autor Oficial',
          thumbnail_url: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const service = createAiService({
      provider: summaryProvider(),
      repository: repo,
      fetchImpl: fetchMock,
    });

    const res = await service.summary('user-1', {
      videoId: 'yt-abcdefghijk',
      mode: 'short',
      save: true,
    });

    expect(repo.upsertVideoForAi).toHaveBeenCalledWith('yt-abcdefghijk', {
      title: 'Título via oEmbed',
      channelName: 'Autor Oficial',
      thumbnailUrl: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
    });
    expect(res.videoId).toBe('yt-abcdefghijk');
  });

  it('still throws not_found for bogus non-YouTube ID without videoMeta', async () => {
    const repo = fakeAiRepository({ findVideo: vi.fn(async () => null) });
    const fetchMock = vi.fn() as unknown as typeof fetch;
    const service = createAiService({
      provider: summaryProvider(),
      repository: repo,
      fetchImpl: fetchMock,
    });

    await expect(
      service.summary('user-1', { videoId: 'missing-video', mode: 'short', save: true }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'not_found' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(repo.upsertVideoForAi).not.toHaveBeenCalled();
  });

  it('transcript upload auto-upserts yt-abcdefghijk via videoMeta/oEmbed and throws 404 for missing-video', async () => {
    const upsertVideoForAi = vi.fn(async (videoId: string, meta: { title: string }) => ({
      id: videoId,
      youtubeId: 'abcdefghijk',
      title: meta.title,
    }));
    const transcriptRepo = {
      findVideo: vi.fn(async () => null),
      upsertVideoForAi,
      upsert: vi.fn(async (_userId: string, videoId: string, data: { segments: unknown[]; language?: string }) => ({
        videoId,
        source: 'user_provided' as const,
        language: data.language ?? null,
        segments: data.segments,
      })),
      find: vi.fn(async () => null),
      remove: vi.fn(async () => ({ count: 0 })),
    } as unknown as TranscriptRepository;

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          title: 'Vídeo oEmbed',
          author_name: 'Canal oEmbed',
          thumbnail_url: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const service = createTranscriptService(transcriptRepo, { fetchImpl: fetchMock });
    const srt = '1\n00:00:01,000 --> 00:00:03,000\nTexto da legenda.';

    const uploaded = await service.upload('user-1', {
      videoId: 'yt-abcdefghijk',
      content: srt,
    });
    expect(uploaded.videoId).toBe('yt-abcdefghijk');
    expect(upsertVideoForAi).toHaveBeenCalledTimes(1);

    await expect(
      service.upload('user-1', { videoId: 'missing-video', content: srt }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'not_found' });
  });
});
