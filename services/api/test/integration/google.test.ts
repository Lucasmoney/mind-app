import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createGoogleRepository } from '../../src/modules/google/google.repository.js';
import {
  closeTestContext,
  createTestContext,
  describeWithDatabase,
  registerUser,
  resetDatabase,
  type TestContext,
} from './helpers.js';

describeWithDatabase('google (integração)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => closeTestContext(ctx));
  beforeEach(async () => resetDatabase(ctx.prisma));

  it('sem credenciais: status informa setupRequired e connect responde 503', async () => {
    const session = await registerUser(ctx.app);

    const status = await ctx.app.inject({ method: 'GET', url: '/v1/google/status', headers: session.headers });
    expect(status.statusCode).toBe(200);
    expect(status.json()).toMatchObject({
      configured: false,
      connected: false,
      setupRequired: { envVar: 'GOOGLE_OAUTH_CLIENT_ID' },
    });

    const connect = await ctx.app.inject({ method: 'GET', url: '/v1/google/connect', headers: session.headers });
    expect(connect.statusCode).toBe(503);
    expect(connect.json().error.code).toBe('google_not_configured');
    expect(connect.json().error.details.setupHint).toContain('GOOGLE_OAUTH_CLIENT_ID');
  });

  it('rotas privadas exigem autenticação', async () => {
    for (const url of [
      '/v1/google/status',
      '/v1/google/connect',
      '/v1/google/subscriptions',
      '/v1/google/playlists',
    ]) {
      const response = await ctx.app.inject({ method: 'GET', url });
      expect(response.statusCode, url).toBe(401);
    }
    const remove = await ctx.app.inject({ method: 'DELETE', url: '/v1/google' });
    expect(remove.statusCode).toBe(401);
  });

  it('subscriptions/playlists sem conexão respondem 409 google_not_connected', async () => {
    const session = await registerUser(ctx.app);
    for (const url of ['/v1/google/subscriptions', '/v1/google/playlists']) {
      const response = await ctx.app.inject({ method: 'GET', url, headers: session.headers });
      expect(response.statusCode, url).toBe(409);
      expect(response.json().error.code).toBe('google_not_connected');
    }
  });

  it('DELETE /v1/google responde 204 mesmo sem conexão', async () => {
    const session = await registerUser(ctx.app);
    const response = await ctx.app.inject({ method: 'DELETE', url: '/v1/google', headers: session.headers });
    expect(response.statusCode).toBe(204);
  });

  it('callback é público e nunca aceita userId da query', async () => {
    const session = await registerUser(ctx.app);
    const response = await ctx.app.inject({
      method: 'GET',
      url: `/v1/google/callback?code=fake&state=${randomUUID()}&userId=${session.user.id}`,
    });
    // No APP_OAUTH_REDIRECT in the test environment: readable HTML error.
    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain('text/html');
    expect(await ctx.prisma.googleAccount.count()).toBe(0);
    expect(await ctx.prisma.oAuthState.count()).toBe(0);
  });

  it('state é de uso único e guarda o dono correto', async () => {
    const session = await registerUser(ctx.app);
    const repository = createGoogleRepository(ctx.prisma);
    const state = `state-${randomUUID()}`;

    await repository.createOAuthState({
      state,
      userId: session.user.id,
      codeVerifier: 'verifier-value',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const first = await repository.consumeOAuthState(state);
    expect(first?.userId).toBe(session.user.id);
    expect(first?.codeVerifier).toBe('verifier-value');

    const second = await repository.consumeOAuthState(state);
    expect(second).toBeNull();
  });

  it('apaga conta Google e states em cascata quando o usuário é removido', async () => {
    const session = await registerUser(ctx.app);
    await ctx.prisma.googleAccount.create({
      data: { userId: session.user.id, email: 'pessoa@gmail.com', accessTokenEnc: 'v1:aa:bb:cc' },
    });
    await ctx.prisma.oAuthState.create({
      data: { state: `state-${randomUUID()}`, userId: session.user.id, codeVerifier: 'v', expiresAt: new Date() },
    });

    await ctx.prisma.user.delete({ where: { id: session.user.id } });

    expect(await ctx.prisma.googleAccount.count()).toBe(0);
    expect(await ctx.prisma.oAuthState.count()).toBe(0);
  });
});
