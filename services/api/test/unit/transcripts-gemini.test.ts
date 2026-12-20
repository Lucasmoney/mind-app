import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { buildApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { createTranscriptService } from '../../src/modules/transcripts/transcripts.service.js';
import type { TranscriptRepository } from '../../src/modules/transcripts/transcripts.repository.js';
import { transcribeYoutubeWithGemini } from '../../src/providers/ai/gemini.js';
import { AiProviderError } from '../../src/providers/ai/types.js';

function makeYoutubeResponse(payload: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: typeof payload === 'string' ? payload : JSON.stringify(payload) }] } }],
    }),
    { status, headers: { 'content-type': 'application/json' } },
  );
}

function fakeTranscriptRepository(overrides: Partial<TranscriptRepository> = {}): TranscriptRepository {
  return {
    findVideo: vi.fn(async (id: string) => ({
      id,
      youtubeId: id.startsWith('yt-') ? id.slice(3) : /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null,
      title: 'Aula de Filosofia',
      channelId: 'ch-1',
      channelName: 'Canal Teste',
      description: '',
      thumbnailUrl: null,
      durationSeconds: 300,
      categoryIds: [],
      kind: 'educational',
      publishedAt: new Date('2026-12-01T00:00:00Z'),
      viewCount: null,
      likeCount: null,
      isShort: false,
      isKids: false,
      clickbaitScore: 0,
      language: 'pt',
      isDemo: false,
      createdAt: new Date('2026-12-01T00:00:00Z'),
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
      publishedAt: new Date('2026-12-01T00:00:00Z'),
      viewCount: null,
      likeCount: null,
      isShort: false,
      isKids: false,
      clickbaitScore: 0,
      language: meta.language ?? null,
      isDemo: false,
      createdAt: new Date('2026-12-01T00:00:00Z'),
    })),
    upsert: vi.fn(async (userId, videoId, data) => ({
      id: 'tr-1',
      userId,
      videoId,
      source: data.source ?? 'user_provided',
      language: data.language ?? null,
      segments: data.segments,
      createdAt: new Date('2026-12-20T00:00:00Z'),
      updatedAt: new Date('2026-12-20T00:00:00Z'),
    })),
    find: vi.fn(async () => null),
    findAnyTranscriptForVideo: vi.fn(async () => null),
    remove: vi.fn(async () => ({ count: 0 })),
    ...overrides,
  } as unknown as TranscriptRepository;
}

describe('transcribeYoutubeWithGemini', () => {
  it('calls Gemini Video Understanding endpoint and parses, normalizes, and sorts JSON segments', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      expect(String(input)).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent',
      );
      expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('AIza-test-key');
      const body = JSON.parse(String(init?.body)) as {
        contents: { parts: { file_data?: { file_uri: string }; text?: string }[] }[];
        generationConfig: { thinkingConfig?: { thinkingLevel: string }; responseMimeType: string };
      };
      expect(body.contents[0]?.parts[0]?.file_data?.file_uri).toBe('https://www.youtube.com/watch?v=abcdefghijk');
      expect(body.generationConfig.responseMimeType).toBe('application/json');
      expect(body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'LOW' });

      return makeYoutubeResponse(
        '```json\n' +
          JSON.stringify({
            language: 'pt-BR',
            segments: [
              { startSeconds: 15, endSeconds: 10, text: ' Segundo trecho ' },
              { startSeconds: 0, endSeconds: 15, text: 'Primeiro trecho' },
              { startSeconds: -2, endSeconds: 5, text: 'Inválido negativo' },
              { startSeconds: 20, endSeconds: 30, text: '   ' },
            ],
          }) +
          '\n```',
      );
    }) as unknown as typeof fetch;

    const result = await transcribeYoutubeWithGemini({
      apiKey: 'AIza-test-key',
      model: 'gemini-3-flash-preview',
      youtubeId: 'abcdefghijk',
      fetchImpl: fetchMock,
    });

    expect(result.language).toBe('pt-BR');
    expect(result.model).toBe('gemini-3-flash-preview');
    expect(result.segments).toEqual([
      { startSeconds: 0, endSeconds: 15, text: 'Primeiro trecho' },
      { startSeconds: 15, endSeconds: 15, text: 'Segundo trecho' },
    ]);
  });

  it('throws AiProviderError when Gemini returns empty segments', async () => {
    const fetchMock = vi.fn(async () =>
      makeYoutubeResponse({ language: 'pt-BR', segments: [] }),
    ) as unknown as typeof fetch;

    await expect(
      transcribeYoutubeWithGemini({
        apiKey: 'AIza-test-key',
        model: 'gemini-2.5-flash',
        youtubeId: 'abcdefghijk',
        fetchImpl: fetchMock,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });
});

describe('transcriptsService.transcribeYoutube & POST /v1/transcripts/transcribe', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throws 503 provider_not_configured when Gemini key is missing', async () => {
    const service = createTranscriptService(fakeTranscriptRepository(), { aiConfig: {} });
    await expect(service.transcribeYoutube('', { videoId: 'yt-abcdefghijk' })).rejects.toMatchObject({
      statusCode: 503,
      code: 'provider_not_configured',
    });
  });

  it('returns 422 not_youtube_video for demo non-YouTube video IDs', async () => {
    const repo = fakeTranscriptRepository({
      findVideo: vi.fn(async () => null),
    });
    const fetchMock = vi.fn() as unknown as typeof fetch;
    const service = createTranscriptService(repo, {
      aiConfig: { gemini: { apiKey: 'AIza-test-key', model: 'gemini-3-flash-preview' } },
      fetchImpl: fetchMock,
    });

    await expect(service.transcribeYoutube('', { videoId: 'demo-stoicism-1' })).rejects.toMatchObject({
      statusCode: 422,
      code: 'not_youtube_video',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    const dbDemoRepo = fakeTranscriptRepository({
      findVideo: vi.fn(async () => ({
        id: 'demo-1',
        youtubeId: null,
        title: 'Demo offline',
        channelId: 'ch-demo',
        channelName: 'Demo',
        description: '',
        thumbnailUrl: null,
        durationSeconds: 120,
        categoryIds: [],
        kind: 'educational' as const,
        publishedAt: new Date(),
        viewCount: null,
        likeCount: null,
        isShort: false,
        isKids: false,
        clickbaitScore: 0,
        language: 'pt',
        isDemo: true,
        createdAt: new Date(),
      })),
    });
    const service2 = createTranscriptService(dbDemoRepo, {
      aiConfig: { gemini: { apiKey: 'AIza-test-key', model: 'gemini-3-flash-preview' } },
      fetchImpl: fetchMock,
    });
    await expect(service2.transcribeYoutube('user-1', { videoId: 'demo-1' })).rejects.toMatchObject({
      statusCode: 422,
      code: 'not_youtube_video',
    });
  });

  it('returns cached transcript without calling Gemini twice', async () => {
    const cachedRow = {
      id: 'tr-cached',
      userId: 'other-user',
      videoId: 'yt-abcdefghijk',
      source: 'official' as const,
      language: 'pt-BR',
      segments: [{ startSeconds: 0, endSeconds: 12, text: 'Fala em cache.' }],
      createdAt: new Date('2026-12-20T10:00:00Z'),
      updatedAt: new Date('2026-12-20T10:00:00Z'),
    };
    const repo = fakeTranscriptRepository({
      findAnyTranscriptForVideo: vi.fn(async () => cachedRow) as unknown as TranscriptRepository['findAnyTranscriptForVideo'],
    });
    const fetchMock = vi.fn() as unknown as typeof fetch;

    const service = createTranscriptService(repo, {
      aiConfig: { gemini: { apiKey: 'AIza-test-key', model: 'gemini-3-flash-preview' } },
      fetchImpl: fetchMock,
    });

    const anonResult = await service.transcribeYoutube('', { videoId: 'yt-abcdefghijk' });
    expect(anonResult).toMatchObject({
      id: 'tr-cached',
      videoId: 'yt-abcdefghijk',
      language: 'pt-BR',
      source: 'official',
      segments: [{ startSeconds: 0, endSeconds: 12, text: 'Fala em cache.' }],
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      cached: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(repo.upsert).not.toHaveBeenCalled();

    const userResult = await service.transcribeYoutube('user-1', { videoId: 'yt-abcdefghijk' });
    expect(userResult.cached).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(repo.upsert).toHaveBeenCalledTimes(1);
  });

  it('works anonymously (empty userId) without DB transcript writes and persists when authenticated', async () => {
    const repo = fakeTranscriptRepository();
    const fetchMock = vi.fn(async () =>
      makeYoutubeResponse({
        language: 'pt-BR',
        segments: [{ startSeconds: 0, endSeconds: 8, text: 'Olá mundo.' }],
      }),
    ) as unknown as typeof fetch;

    const service = createTranscriptService(repo, {
      aiConfig: { gemini: { apiKey: 'AIza-test-key', model: 'gemini-3-flash-preview' } },
      fetchImpl: fetchMock,
    });

    const anonRes = await service.transcribeYoutube(undefined, { videoId: 'yt-abcdefghijk' });
    expect(anonRes).toMatchObject({
      id: 'yt-abcdefghijk',
      videoId: 'yt-abcdefghijk',
      language: 'pt-BR',
      source: 'official',
      segments: [{ startSeconds: 0, endSeconds: 8, text: 'Olá mundo.' }],
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      cached: false,
    });
    expect(typeof anonRes.createdAt).toBe('string');
    expect(repo.upsert).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const authRes = await service.transcribeYoutube('user-1', { videoId: 'yt-abcdefghijk' });
    expect(authRes).toMatchObject({
      id: 'tr-1',
      videoId: 'yt-abcdefghijk',
      language: 'pt-BR',
      source: 'official',
      provider: 'gemini',
      cached: false,
    });
    expect(repo.upsert).toHaveBeenCalledWith('user-1', 'yt-abcdefghijk', {
      segments: [{ startSeconds: 0, endSeconds: 8, text: 'Olá mundo.' }],
      language: 'pt-BR',
      source: 'official',
    });
  });

  it('POST /v1/transcripts/transcribe works without auth (optionalAuthenticate) and rejects demo videos with 422', async () => {
    const fetchStub = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('youtube.com/oembed')) {
        return new Response(JSON.stringify({ title: 'Vídeo Real', author_name: 'Canal Real' }), { status: 200 });
      }
      return makeYoutubeResponse({
        language: 'pt-BR',
        segments: [{ startSeconds: 0, endSeconds: 10, text: 'Transcrição via rota.' }],
      });
    });
    vi.stubGlobal('fetch', fetchStub);

    const fakePrisma = {
      video: {
        findUnique: vi.fn(async () => null),
        findFirst: vi.fn(async () => null),
      },
      channel: {
        findFirst: vi.fn(async () => null),
        upsert: vi.fn(async () => ({ id: 'youtube-external', name: 'YouTube' })),
      },
      transcript: {
        findUnique: vi.fn(async () => null),
        findFirst: vi.fn(async () => null),
        upsert: vi.fn(),
        deleteMany: vi.fn(),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          video: {
            findUnique: vi.fn(async () => null),
            upsert: vi.fn(async ({ create }: { create: { id: string; youtubeId: string | null; title: string } }) => ({
              ...create,
              createdAt: new Date(),
            })),
          },
          channel: {
            findFirst: vi.fn(async () => null),
            upsert: vi.fn(async () => ({ id: 'youtube-external', name: 'YouTube' })),
          },
        }),
      ),
    } as unknown as PrismaClient;

    const config = loadConfig({
      DATABASE_URL: 'postgresql://mind:mind@localhost:5432/mind_test',
      JWT_ACCESS_SECRET: 'test-secret-that-is-long-enough-for-validation',
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'AIza-test-key',
    });

    const app = await buildApp({ config, prisma: fakePrisma, logger: false });
    await app.ready();

    const demoResponse = await app.inject({
      method: 'POST',
      url: '/v1/transcripts/transcribe',
      payload: { videoId: 'demo-1' },
    });
    expect(demoResponse.statusCode).toBe(422);
    expect(demoResponse.json()).toMatchObject({ error: { code: 'not_youtube_video' } });

    const okResponse = await app.inject({
      method: 'POST',
      url: '/v1/transcripts/transcribe',
      payload: { videoId: 'yt-abcdefghijk' },
    });
    expect(okResponse.statusCode).toBe(200);
    expect(okResponse.json()).toMatchObject({
      id: 'yt-abcdefghijk',
      videoId: 'yt-abcdefghijk',
      source: 'official',
      language: 'pt-BR',
      segments: [{ startSeconds: 0, endSeconds: 10, text: 'Transcrição via rota.' }],
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
      cached: false,
    });

    await app.close();
  });
});
