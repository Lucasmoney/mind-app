import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createAuthRepository } from './auth.repository.js';
import { createAuthService } from './auth.service.js';
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from './auth.schemas.js';

export interface AuthRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

const authRateLimit = (config: AppConfig) => ({
  // Tests register many users from one IP; production keeps the strict limit.
  max: config.nodeEnv === 'test' ? 10_000 : 10,
  timeWindow: '1 minute',
});

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (app, options) => {
  const repository = createAuthRepository(options.prisma);
  const service = createAuthService({
    repository,
    config: options.config,
    signAccessToken: (payload) => app.jwt.sign(payload),
  });

  app.post(
    '/register',
    { config: { rateLimit: authRateLimit(options.config) } },
    async (request, reply) => {
      const input = parseWith(registerSchema, request.body);
      const session = await service.register(input);
      return reply.status(201).send(session);
    },
  );

  app.post('/login', { config: { rateLimit: authRateLimit(options.config) } }, async (request) => {
    const input = parseWith(loginSchema, request.body);
    return service.login(input);
  });

  app.post(
    '/refresh',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request) => {
      const input = parseWith(refreshSchema, request.body);
      return service.refresh(input.refreshToken);
    },
  );

  app.post('/logout', async (request, reply) => {
    const input = parseWith(logoutSchema, request.body);
    await service.logout(input.refreshToken);
    return reply.status(204).send();
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request) => service.me(request.userId));
};
