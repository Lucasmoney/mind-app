import { randomUUID } from 'node:crypto';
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

describeWithDatabase('economia e missões (integração)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => closeTestContext(ctx));
  beforeEach(async () => resetDatabase(ctx.prisma));

  async function watchFully(headers: { authorization: string }, videoId: string, foregroundSeconds = 600) {
    return ctx.app.inject({
      method: 'PUT',
      url: '/v1/progress',
      headers,
      payload: { videoId, positionSeconds: 600, durationSeconds: 600, foregroundSeconds },
    });
  }

  it('paga a recompensa de vídeo uma única vez e mantém o saldo', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);
    await watchFully(user.headers, video.id);

    const first = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/reward',
      headers: user.headers,
      payload: { activity: 'watch_educational', contentId: video.id },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().reward.granted.xp).toBeGreaterThan(0);

    const balanceAfterFirst = (
      await ctx.app.inject({ method: 'GET', url: '/v1/economy/balance', headers: user.headers })
    ).json();

    const second = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/reward',
      headers: user.headers,
      payload: { activity: 'watch_educational', contentId: video.id },
    });
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe('duplicate_reward');

    const balanceAfterSecond = (
      await ctx.app.inject({ method: 'GET', url: '/v1/economy/balance', headers: user.headers })
    ).json();
    expect(balanceAfterSecond.xp).toBe(balanceAfterFirst.xp);
    expect(balanceAfterSecond.coins).toBe(balanceAfterFirst.coins);

    const entries = await ctx.prisma.ledgerEntry.findMany({
      where: { userId: user.user.id, source: 'watch_educational', sourceId: video.id },
    });
    expect(entries).toHaveLength(2); // one XP + one coins entry
  });

  it('não paga vídeo assistido pela metade nem só em segundo plano', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);

    await ctx.app.inject({
      method: 'PUT',
      url: '/v1/progress',
      headers: user.headers,
      payload: { videoId: video.id, positionSeconds: 60, durationSeconds: 600, foregroundSeconds: 60 },
    });
    const incomplete = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/reward',
      headers: user.headers,
      payload: { activity: 'watch_educational', contentId: video.id },
    });
    expect(incomplete.statusCode).toBe(422);
    expect(incomplete.json().error.code).toBe('incomplete_watch');

    const other = await createVideoFixture(ctx.prisma);
    await ctx.app.inject({
      method: 'PUT',
      url: '/v1/progress',
      headers: user.headers,
      payload: { videoId: other.id, positionSeconds: 600, durationSeconds: 600, foregroundSeconds: 0, backgroundSeconds: 600 },
    });
    const passive = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/reward',
      headers: user.headers,
      payload: { activity: 'watch_educational', contentId: other.id },
    });
    expect(passive.statusCode).toBe(422);
    expect(passive.json().error.code).toBe('passive_playback');
  });

  it('não paga duas vezes quando duas requisições idênticas chegam juntas', async () => {
    const user = await registerUser(ctx.app);
    const video = await createVideoFixture(ctx.prisma);
    await watchFully(user.headers, video.id);

    const payload = { activity: 'watch_educational', contentId: video.id };
    const [first, second] = await Promise.all([
      ctx.app.inject({ method: 'POST', url: '/v1/economy/reward', headers: user.headers, payload }),
      ctx.app.inject({ method: 'POST', url: '/v1/economy/reward', headers: user.headers, payload }),
    ]);
    const statuses = [first.statusCode, second.statusCode].sort();
    expect(statuses).toEqual([200, 409]);

    const entries = await ctx.prisma.ledgerEntry.findMany({
      where: { userId: user.user.id, source: 'watch_educational', sourceId: video.id },
    });
    expect(entries).toHaveLength(2);
  });

  it('resgata a missão uma única vez', async () => {
    const user = await registerUser(ctx.app);
    const mission = await ctx.prisma.mission.create({
      data: {
        userId: user.user.id,
        key: `mission-${randomUUID()}`,
        title: 'Missão de teste',
        description: 'resgatar uma vez',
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

    const first = await ctx.app.inject({ method: 'POST', url: `/v1/missions/${mission.id}/claim`, headers: user.headers });
    expect(first.statusCode).toBe(200);
    expect(first.json().granted).toEqual({ xp: 10, coins: 5 });

    const second = await ctx.app.inject({ method: 'POST', url: `/v1/missions/${mission.id}/claim`, headers: user.headers });
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe('mission_already_claimed');

    const entries = await ctx.prisma.ledgerEntry.findMany({
      where: { userId: user.user.id, source: 'mission', sourceId: mission.id },
    });
    expect(entries).toHaveLength(2);
  });

  it('avança missão apenas com ação verificada e resgata só depois de concluir', async () => {
    const user = await registerUser(ctx.app);
    const note = (
      await ctx.app.inject({
        method: 'POST',
        url: '/v1/library/notes',
        headers: user.headers,
        payload: { title: 'Nota', body: 'aprendi algo' },
      })
    ).json();
    const mission = await ctx.prisma.mission.create({
      data: {
        userId: user.user.id,
        key: `mission-${randomUUID()}`,
        title: 'Escrever nota',
        description: '',
        kind: 'daily',
        metric: 'note',
        target: 1,
        xpReward: 5,
        coinReward: 2,
        periodKey: '2026-12-16',
      },
    });

    const early = await ctx.app.inject({ method: 'POST', url: `/v1/missions/${mission.id}/claim`, headers: user.headers });
    expect(early.statusCode).toBe(409);
    expect(early.json().error.code).toBe('mission_not_completed');

    const advance = await ctx.app.inject({
      method: 'POST',
      url: '/v1/missions/advance',
      headers: user.headers,
      payload: { activity: 'note', contentId: note.id },
    });
    expect(advance.statusCode).toBe(200);
    expect(advance.json().updated.some((item: { id: string; progress: number }) => item.id === mission.id && item.progress === 1)).toBe(true);

    const claim = await ctx.app.inject({ method: 'POST', url: `/v1/missions/${mission.id}/claim`, headers: user.headers });
    expect(claim.statusCode).toBe(200);
  });

  it('gera missões diárias de forma idempotente', async () => {
    const user = await registerUser(ctx.app);
    const first = await ctx.app.inject({ method: 'POST', url: '/v1/missions/generate', headers: user.headers, payload: { kind: 'daily' } });
    const second = await ctx.app.inject({ method: 'POST', url: '/v1/missions/generate', headers: user.headers, payload: { kind: 'daily' } });
    expect(first.statusCode).toBe(201);
    expect(second.json().items).toHaveLength(first.json().items.length);

    const list = await ctx.app.inject({ method: 'GET', url: '/v1/missions?kind=daily', headers: user.headers });
    expect(list.json().items).toHaveLength(first.json().items.length);
    expect(await ctx.prisma.mission.count({ where: { userId: user.user.id } })).toBe(first.json().items.length);
  });

  it('nunca deixa o saldo de moedas ficar negativo', async () => {
    const user = await registerUser(ctx.app);
    const start = user.profile.coins;
    const cheap = await ctx.prisma.equipment.create({
      data: { name: 'Anel barato', slot: 'ring', description: '', priceCoins: 40, artKey: 'ring' },
    });
    const expensive = await ctx.prisma.equipment.create({
      data: { name: 'Capuz caro', slot: 'head', description: '', priceCoins: start + 10, artKey: 'head' },
    });

    const first = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/purchase',
      headers: user.headers,
      payload: { kind: 'equipment', itemId: cheap.id },
    });
    expect(first.statusCode).toBe(200);

    const second = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/purchase',
      headers: user.headers,
      payload: { kind: 'equipment', itemId: expensive.id },
    });
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe('insufficient_coins');

    const balance = (
      await ctx.app.inject({ method: 'GET', url: '/v1/economy/balance', headers: user.headers })
    ).json();
    expect(balance.coins).toBe(start - 40);
    expect(balance.coins).toBeGreaterThanOrEqual(0);
  });

  it('resgate de recompensa pessoal é idempotente pela chave do cliente', async () => {
    const user = await registerUser(ctx.app);
    const start = user.profile.coins;
    const reward = (
      await ctx.app.inject({
        method: 'POST',
        url: '/v1/shop/rewards',
        headers: user.headers,
        payload: { title: 'Um café', costCoins: 5 },
      })
    ).json();
    const idempotencyKey = `redeem-${randomUUID()}`;

    const first = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/redeem',
      headers: user.headers,
      payload: { rewardId: reward.id, idempotencyKey },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().duplicate).toBe(false);

    const retry = await ctx.app.inject({
      method: 'POST',
      url: '/v1/economy/redeem',
      headers: user.headers,
      payload: { rewardId: reward.id, idempotencyKey },
    });
    expect(retry.statusCode).toBe(200);
    expect(retry.json().duplicate).toBe(true);

    const balance = (
      await ctx.app.inject({ method: 'GET', url: '/v1/economy/balance', headers: user.headers })
    ).json();
    expect(balance.coins).toBe(start - 5); // charged once
  });
});
