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

/**
 * The central privacy rule: a userId in the body is never trusted, and user A
 * can never read or change user B's rows (404, not 403).
 */
describeWithDatabase('ownership isolado por usuário (integração)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => closeTestContext(ctx));
  beforeEach(async () => resetDatabase(ctx.prisma));

  it('B não lê nem altera anotação de A', async () => {
    const a = await registerUser(ctx.app);
    const b = await registerUser(ctx.app);

    const created = await ctx.app.inject({
      method: 'POST',
      url: '/v1/library/notes',
      headers: a.headers,
      payload: { title: 'Nota de A', body: 'conteúdo privado', tags: ['privado'] },
    });
    expect(created.statusCode).toBe(201);
    const note = created.json();

    const read = await ctx.app.inject({ method: 'GET', url: `/v1/library/notes/${note.id}`, headers: b.headers });
    const update = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/library/notes/${note.id}`,
      headers: b.headers,
      payload: { title: 'invadida' },
    });
    const remove = await ctx.app.inject({ method: 'DELETE', url: `/v1/library/notes/${note.id}`, headers: b.headers });

    expect(read.statusCode).toBe(404);
    expect(update.statusCode).toBe(404);
    expect(remove.statusCode).toBe(404);

    const stillThere = await ctx.app.inject({ method: 'GET', url: `/v1/library/notes/${note.id}`, headers: a.headers });
    expect(stillThere.statusCode).toBe(200);
    expect(stillThere.json().title).toBe('Nota de A');
  });

  it('B não lê nem altera coleção de A e não adiciona itens nela', async () => {
    const a = await registerUser(ctx.app);
    const b = await registerUser(ctx.app);
    const collection = (
      await ctx.app.inject({
        method: 'POST',
        url: '/v1/library/collections',
        headers: a.headers,
        payload: { name: 'Favoritos de A' },
      })
    ).json();

    const read = await ctx.app.inject({ method: 'GET', url: `/v1/library/collections/${collection.id}`, headers: b.headers });
    const update = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/library/collections/${collection.id}`,
      headers: b.headers,
      payload: { name: 'invadida' },
    });
    const remove = await ctx.app.inject({ method: 'DELETE', url: `/v1/library/collections/${collection.id}`, headers: b.headers });
    const item = await ctx.app.inject({
      method: 'POST',
      url: `/v1/library/collections/${collection.id}/items`,
      headers: b.headers,
      payload: { videoId: 'qualquer' },
    });

    expect(read.statusCode).toBe(404);
    expect(update.statusCode).toBe(404);
    expect(remove.statusCode).toBe(404);
    expect(item.statusCode).toBe(404);
  });

  it('B não vê o progresso de A no mesmo vídeo', async () => {
    const a = await registerUser(ctx.app);
    const b = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);

    const saved = await ctx.app.inject({
      method: 'PUT',
      url: '/v1/progress',
      headers: a.headers,
      payload: { videoId: video.id, positionSeconds: 300, durationSeconds: 600, foregroundSeconds: 300 },
    });
    expect(saved.statusCode).toBe(200);

    const aProgress = await ctx.app.inject({ method: 'GET', url: `/v1/progress/${video.id}`, headers: a.headers });
    const bProgress = await ctx.app.inject({ method: 'GET', url: `/v1/progress/${video.id}`, headers: b.headers });
    expect(aProgress.json().progress.positionSeconds).toBe(300);
    expect(bProgress.json().progress).toBeNull();
  });

  it('B não resgata missão de A', async () => {
    const a = await registerUser(ctx.app);
    const b = await registerUser(ctx.app);
    const mission = await ctx.prisma.mission.create({
      data: {
        userId: a.user.id,
        key: 'mission-owner-test',
        title: 'Missão de A',
        description: 'só de A',
        kind: 'daily',
        metric: 'note',
        target: 1,
        progress: 1,
        xpReward: 10,
        coinReward: 5,
        periodKey: '2026-12-16',
        completedAt: new Date(),
      },
    });

    const claim = await ctx.app.inject({ method: 'POST', url: `/v1/missions/${mission.id}/claim`, headers: b.headers });
    expect(claim.statusCode).toBe(404);

    const ownerClaim = await ctx.app.inject({ method: 'POST', url: `/v1/missions/${mission.id}/claim`, headers: a.headers });
    expect(ownerClaim.statusCode).toBe(200);
  });

  it('B não altera recompensa pessoal de A', async () => {
    const a = await registerUser(ctx.app);
    const b = await registerUser(ctx.app);
    const reward = (
      await ctx.app.inject({
        method: 'POST',
        url: '/v1/shop/rewards',
        headers: a.headers,
        payload: { title: 'Café', costCoins: 5 },
      })
    ).json();

    const update = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/shop/rewards/${reward.id}`,
      headers: b.headers,
      payload: { title: 'invadida' },
    });
    const remove = await ctx.app.inject({ method: 'DELETE', url: `/v1/shop/rewards/${reward.id}`, headers: b.headers });
    const redeem = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/redeem',
      headers: b.headers,
      payload: { rewardId: reward.id },
    });

    expect(update.statusCode).toBe(404);
    expect(remove.statusCode).toBe(404);
    expect(redeem.statusCode).toBe(404);
  });

  it('B não lê a conversa de IA de A', async () => {
    const a = await registerUser(ctx.app);
    const b = await registerUser(ctx.app);
    const conversation = await ctx.prisma.aiConversation.create({
      data: { userId: a.user.id, title: 'Conversa de A' },
    });
    const response = await ctx.app.inject({
      method: 'GET',
      url: `/v1/ai/conversations/${conversation.id}`,
      headers: b.headers,
    });
    expect(response.statusCode).toBe(404);
  });
});
