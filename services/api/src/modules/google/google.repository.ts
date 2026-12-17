import type { PrismaClient } from '@prisma/client';

/**
 * Persistence for the Google/YouTube integration.
 *
 * The repository returns plain record shapes (not Prisma models) so the service
 * can be unit-tested against an in-memory fake. Every query is scoped by the
 * authenticated `userId`; nothing here accepts a user id from a request body.
 */

export interface GoogleAccountRecord {
  id: string;
  userId: string;
  googleUserId: string | null;
  email: string | null;
  accessTokenEnc: string | null;
  refreshTokenEnc: string | null;
  scope: string | null;
  tokenExpiresAt: Date | null;
}

export interface OAuthStateRecord {
  id: string;
  state: string;
  userId: string;
  codeVerifier: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface GoogleAccountUpsert {
  userId: string;
  googleUserId?: string;
  email?: string;
  accessTokenEnc?: string;
  refreshTokenEnc?: string;
  scope?: string;
  tokenExpiresAt?: Date;
}

export interface GoogleAccountTokenUpdate {
  accessTokenEnc: string;
  refreshTokenEnc?: string;
  scope?: string;
  tokenExpiresAt: Date | null;
}

export interface OAuthStateCreate {
  state: string;
  userId: string;
  codeVerifier: string;
  expiresAt: Date;
}

export interface GoogleRepository {
  findAccountByUserId(userId: string): Promise<GoogleAccountRecord | null>;
  upsertAccount(input: GoogleAccountUpsert): Promise<GoogleAccountRecord>;
  updateAccountTokens(userId: string, data: GoogleAccountTokenUpdate): Promise<GoogleAccountRecord>;
  deleteAccount(userId: string): Promise<void>;
  createOAuthState(input: OAuthStateCreate): Promise<OAuthStateRecord>;
  /**
   * Atomically deletes and returns the state row. Returns null when the state
   * does not exist (never issued, already used or expired-and-cleaned): this is
   * what makes a state single-use.
   */
  consumeOAuthState(state: string): Promise<OAuthStateRecord | null>;
  deleteExpiredOAuthStates(now: Date): Promise<number>;
}

const ACCOUNT_FIELDS = {
  id: true,
  userId: true,
  googleUserId: true,
  email: true,
  accessTokenEnc: true,
  refreshTokenEnc: true,
  scope: true,
  tokenExpiresAt: true,
} as const;

const STATE_FIELDS = {
  id: true,
  state: true,
  userId: true,
  codeVerifier: true,
  createdAt: true,
  expiresAt: true,
} as const;

export function createGoogleRepository(prisma: PrismaClient): GoogleRepository {
  return {
    findAccountByUserId(userId) {
      return prisma.googleAccount.findUnique({ where: { userId }, select: ACCOUNT_FIELDS });
    },

    upsertAccount(input) {
      const { userId, ...data } = input;
      return prisma.googleAccount.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
        select: ACCOUNT_FIELDS,
      });
    },

    updateAccountTokens(userId, data) {
      return prisma.googleAccount.update({ where: { userId }, data, select: ACCOUNT_FIELDS });
    },

    async deleteAccount(userId) {
      await prisma.googleAccount.deleteMany({ where: { userId } });
    },

    createOAuthState(input) {
      return prisma.oAuthState.create({ data: input, select: STATE_FIELDS });
    },

    async consumeOAuthState(state) {
      try {
        return await prisma.oAuthState.delete({ where: { state }, select: STATE_FIELDS });
      } catch (error) {
        // P2025: record not found. The state was already used or never existed.
        if ((error as { code?: string }).code === 'P2025') return null;
        throw error;
      }
    },

    async deleteExpiredOAuthStates(now) {
      const result = await prisma.oAuthState.deleteMany({ where: { expiresAt: { lte: now } } });
      return result.count;
    },
  };
}
