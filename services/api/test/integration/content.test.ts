import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import {
  closeTestContext,
  createTestContext,
  createVideoFixture,
  describeWithDatabase,
  registerUser,
  resetDatabase,
  type TestContext,
} from './helpers.js';

const SRT = `1
00:00:01,000 --> 00:00:04,000
A filosofia começa com uma pergunta bem formulada.

2
00:00:05,000 --> 00:00:09,000
Sócrates perguntava antes de responder.`;

/**
 * Honest states: with no external key the API says exactly what is missing
 * instead of pretending an integration exists.
 */
describeWithDatabase('estados não configurados (integração)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => closeTestContext(ctx));
  beforeEach(async () => resetDatabase(ctx.prisma));

  it('sem YOUTUBE_API_KEY responde catálogo demo marcado isDemo com setupRequired', async () => {
    const user = await registerUser(ctx.app);
    const channel = await ctx.prisma.channel.create({ data: { name: 'Demo', avatarSeed: 'demo' } });
    await ctx.prisma.video.create({
      data: {
        title: '[Demo] Vídeo de exemplo',
        channelId: channel.id,
        channelName: channel.name,
        description: 'Conteúdo de demonstração.',
        durationSeconds: 300,
        categoryIds: ['philosophy'],
        publishedAt: new Date('2026-12-01T00:00:00Z'),
        isDemo: true,
      },
    });

    const response = await ctx.app.inject({ method: 'GET', url: '/v1/videos', headers: user.headers });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.source).toBe('demo');
    expect(body.searchEnabled).toBe(false);
    expect(body.setupRequired).toMatchObject({ integration: 'youtube', envVar: 'YOUTUBE_API_KEY' });
    expect(body.items[0].isDemo).toBe(true);
  });

  it('IA sem provedor responde 503 provider_not_configured com setupHint', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/ai/summary',
      headers: user.headers,
      payload: {
        videoId: video.id,
        transcript: { segments: [{ startSeconds: 0, endSeconds: 5, text: 'Uma fala qualquer sobre o tema.' }] },
      },
    });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe('provider_not_configured');
    expect(response.json().error.details.setupHint).toBeTruthy();
  });

  it('IA sem transcrição: resumo usa metadados (503 sem provedor) e chat exige transcrição (422)', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);

    // Summary may analyze title/description only. Without a configured provider
    // the honest answer is 503, not a fabricated summary.
    const summary = await ctx.app.inject({
      method: 'POST',
      url: '/v1/ai/summary',
      headers: user.headers,
      payload: { videoId: video.id },
    });
    expect(summary.statusCode).toBe(503);
    expect(summary.json().error.code).toBe('provider_not_configured');

    // Chat must quote the video, so it still refuses without a transcript.
    const chat = await ctx.app.inject({
      method: 'POST',
      url: '/v1/ai/chat',
      headers: user.headers,
      payload: { videoId: video.id, question: 'Qual é a ideia principal?' },
    });
    expect(chat.statusCode).toBe(422);
    expect(chat.json().error.code).toBe('transcript_unavailable');
  });

  it('upload de SRT pelo usuário cria e devolve a transcrição', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);

    const upload = await ctx.app.inject({
      method: 'POST',
      url: '/v1/transcripts',
      headers: user.headers,
      payload: { videoId: video.id, content: SRT },
    });
    expect(upload.statusCode).toBe(201);
    expect(upload.json().source).toBe('user_provided');
    expect(upload.json().segments).toHaveLength(2);

    const read = await ctx.app.inject({ method: 'GET', url: `/v1/transcripts/${video.id}`, headers: user.headers });
    expect(read.statusCode).toBe(200);
    expect(read.json().segments[0].text).toContain('filosofia');
  });

  it('auto-cadastra vídeo yt-* via videoMeta em /v1/transcripts e /v1/ai/summary, mantendo 404 para missing-video', async () => {
    const user = await registerUser(ctx.app);

    const upload = await ctx.app.inject({
      method: 'POST',
      url: '/v1/transcripts',
      headers: user.headers,
      payload: {
        videoId: 'yt-abcdefghijk',
        content: SRT,
        videoMeta: {
          title: 'Vídeo YouTube RSS',
          channelId: 'UCtestchannel',
          channelName: 'Canal Teste',
          description: 'Descrição real.',
          durationSeconds: 420,
        },
      },
    });
    expect(upload.statusCode).toBe(201);
    expect(upload.json().videoId).toBe('yt-abcdefghijk');

    const storedVideo = await ctx.prisma.video.findUnique({ where: { id: 'yt-abcdefghijk' } });
    expect(storedVideo).toMatchObject({
      id: 'yt-abcdefghijk',
      youtubeId: 'abcdefghijk',
      title: 'Vídeo YouTube RSS',
      channelName: 'Canal Teste',
      durationSeconds: 420,
    });

    const summary = await ctx.app.inject({
      method: 'POST',
      url: '/v1/ai/summary',
      headers: user.headers,
      payload: {
        videoId: 'yt-lmnopqrstuv',
        videoMeta: { title: 'Outro Vídeo YouTube', channelName: 'Outro Canal' },
      },
    });
    expect(summary.statusCode).toBe(503);
    expect(summary.json().error.code).toBe('provider_not_configured');

    const missing = await ctx.app.inject({
      method: 'POST',
      url: '/v1/transcripts',
      headers: user.headers,
      payload: { videoId: 'missing-video', content: SRT },
    });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('not_found');
  });

  it('rejeita legenda inválida com 400', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/transcripts',
      headers: user.headers,
      payload: { videoId: video.id, content: 'isto não é uma legenda' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('catálogo de música assume que YouTube Music não existe', async () => {
    const user = await registerUser(ctx.app);
    const response = await ctx.app.inject({ method: 'GET', url: '/v1/music/tracks', headers: user.headers });
    expect(response.statusCode).toBe(200);
    expect(response.json().integrations.youtubeMusic.available).toBe(false);
  });

  it('/health responde com estado real do banco', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', db: 'up' });
  });
});
