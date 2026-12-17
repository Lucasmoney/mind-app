import { randomUUID } from 'node:crypto';
import { describe } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { buildApp } from '../../src/app.js';
import { createPrismaClient } from '../../src/prisma.js';
import { loadConfig } from '../../src/config.js';

/**
 * Integration tests run against a real Postgres (TEST_DATABASE_URL) and are
 * skipped, not faked, when no database is available.
 */
export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);
export const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

export interface TestContext {
  app: FastifyInstance;
  prisma: PrismaClient;
}

export async function createTestContext(): Promise<TestContext> {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) throw new Error('TEST_DATABASE_URL não definida.');
  const prisma = createPrismaClient(databaseUrl);
  const config = loadConfig({
    DATABASE_URL: databaseUrl,
    JWT_ACCESS_SECRET: 'test-secret-that-is-long-enough-for-validation',
    NODE_ENV: 'test',
  });
  const app = await buildApp({ config, prisma, logger: false });
  await app.ready();
  return { app, prisma };
}

export async function closeTestContext(context: TestContext): Promise<void> {
  await context.app.close();
  await context.prisma.$disconnect();
}

/** Cascade from users wipes every user-owned row; catalog rows are removed too. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.user.deleteMany();
  await prisma.video.deleteMany();
  await prisma.channel.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.pet.deleteMany();
  await prisma.musicTrack.deleteMany();
}

export interface RegisteredUser {
  user: { id: string; email: string; displayName: string };
  profile: { coins: number; xp: number };
  accessToken: string;
  refreshToken: string;
  email: string;
  headers: { authorization: string };
}

export async function registerUser(
  app: FastifyInstance,
  overrides: { email?: string; password?: string; displayName?: string } = {},
): Promise<RegisteredUser> {
  const email = overrides.email ?? `user-${randomUUID()}@test.dev`;
  const response = await app.inject({
    method: 'POST',
    url: '/v1/auth/register',
    payload: { email, password: overrides.password ?? 'Secret123!', displayName: overrides.displayName ?? 'Pessoa Teste' },
  });
  if (response.statusCode !== 201) throw new Error(`register failed: ${response.statusCode} ${response.body}`);
  const body = response.json() as Omit<RegisteredUser, 'email' | 'headers'>;
  return { ...body, email, headers: { authorization: `Bearer ${body.accessToken}` } };
}

export async function createVideoFixture(
  prisma: PrismaClient,
  overrides: { durationSeconds?: number; categoryIds?: string[]; kind?: 'educational' | 'documentary' } = {},
) {
  const channel = await prisma.channel.create({ data: { name: 'Canal Teste', avatarSeed: 'test' } });
  return prisma.video.create({
    data: {
      title: 'Vídeo de Teste',
      channelId: channel.id,
      channelName: channel.name,
      description: 'descrição',
      durationSeconds: overrides.durationSeconds ?? 600,
      categoryIds: overrides.categoryIds ?? ['philosophy'],
      kind: overrides.kind ?? 'educational',
      publishedAt: new Date('2026-12-01T00:00:00Z'),
    },
  });
}
