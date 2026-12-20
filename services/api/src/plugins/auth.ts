import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import type { AppConfig } from '../config.js';
import { unauthorized } from '../lib/errors.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; email: string };
    user: { sub: string; email: string };
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateOptional: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    optionalAuthenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    userId: string;
  }
}

/**
 * Access-token authentication.
 *
 * Short-lived JWT access tokens (default 15 min) are verified here; refresh
 * tokens are opaque random strings handled by the auth module. `request.userId`
 * is the ONLY source of user identity for routes: a userId in a body or query
 * is never trusted.
 */
export async function registerAuth(app: FastifyInstance, config: AppConfig): Promise<void> {
  await app.register(fastifyJwt, {
    secret: config.jwt.accessSecret,
    sign: { expiresIn: config.jwt.accessTtlSeconds },
  });

  app.decorateRequest('userId', '');

  app.decorate('authenticate', async (request: FastifyRequest, _reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      throw unauthorized('Token de acesso ausente ou inválido.', 'invalid_token');
    }
    request.userId = request.user.sub;
  });

  const optionalAuthHandler = async (request: FastifyRequest, _reply: FastifyReply) => {
    if (!request.headers.authorization) {
      request.userId = '';
      return;
    }
    try {
      await request.jwtVerify();
      request.userId = request.user.sub;
    } catch {
      request.userId = '';
    }
  };

  app.decorate('authenticateOptional', optionalAuthHandler);
  app.decorate('optionalAuthenticate', optionalAuthHandler);
}

/** Re-exported so route modules can type their `preHandler` arrays. */
export type Authenticate = FastifyInstance['authenticate'];
