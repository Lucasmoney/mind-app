import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_ECONOMY_CONFIG } from '@mind/core';
import {
  closeTestContext,
  createTestContext,
  describeWithDatabase,
  registerUser,
  resetDatabase,
  type TestContext,
} from './helpers.js';

describeWithDatabase('auth (integração)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => closeTestContext(ctx));
  beforeEach(async () => resetDatabase(ctx.prisma));

  it('registra, devolve tokens e lê /v1/auth/me', async () => {
    const session = await registerUser(ctx.app);
    expect(session.accessToken).toBeTruthy();
    expect(session.refreshToken).toBeTruthy();
    expect(session.profile.coins).toBe(DEFAULT_ECONOMY_CONFIG.signupBonus.coins); // bônus de cadastro

    const me = await ctx.app.inject({ method: 'GET', url: '/v1/auth/me', headers: session.headers });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe(session.email);
    expect(me.json().user).not.toHaveProperty('passwordHash');

    const bonus = await ctx.prisma.ledgerEntry.findMany({
      where: { userId: session.user.id, source: 'signup_bonus' },
    });
    expect(bonus).toHaveLength(1);
  });

  it('não aceita e-mail duplicado', async () => {
    const session = await registerUser(ctx.app);
    const duplicate = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: { email: session.email, password: 'Secret123!', displayName: 'Outra' },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe('email_in_use');
  });

  it('rejeita senha errada com a mesma resposta de e-mail inexistente', async () => {
    const session = await registerUser(ctx.app);
    const wrong = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: session.email, password: 'senha-errada' },
    });
    const unknown = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'ninguem@test.dev', password: 'senha-errada' },
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json().error.code).toBe(unknown.json().error.code);
  });

  it('rotaciona o refresh token e revoga a família em caso de reuso', async () => {
    const session = await registerUser(ctx.app);

    const first = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    });
    expect(first.statusCode).toBe(200);
    const rotated = first.json();
    expect(rotated.refreshToken).not.toBe(session.refreshToken);

    const reuse = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    });
    expect(reuse.statusCode).toBe(401);
    expect(reuse.json().error.code).toBe('refresh_reuse_detected');

    // A família inteira morreu: o token rotacionado também não vale mais.
    const afterReuse = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: rotated.refreshToken },
    });
    expect(afterReuse.statusCode).toBe(401);
  });

  it('exige token nas rotas protegidas', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/v1/me' });
    expect(response.statusCode).toBe(401);
  });

  it('logout revoga o refresh token', async () => {
    const session = await registerUser(ctx.app);
    const logout = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/logout',
      payload: { refreshToken: session.refreshToken },
    });
    expect(logout.statusCode).toBe(204);

    const refresh = await ctx.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    });
    expect(refresh.statusCode).toBe(401);
  });

  it('DELETE /v1/me apaga a conta e os dados em cascata', async () => {
    const session = await registerUser(ctx.app);
    const response = await ctx.app.inject({ method: 'DELETE', url: '/v1/me', headers: session.headers });
    expect(response.statusCode).toBe(204);
    expect(await ctx.prisma.user.count({ where: { id: session.user.id } })).toBe(0);
    expect(await ctx.prisma.profile.count({ where: { userId: session.user.id } })).toBe(0);
  });
});
