import type { PrismaClient } from '@prisma/client';

export function createAuthRepository(prisma: PrismaClient) {
  return {
    findUserByEmail(email: string) {
      return prisma.user.findUnique({ where: { email } });
    },

    findUserById(id: string) {
      return prisma.user.findUnique({ where: { id }, include: { profile: true } });
    },

    createUser(input: {
      id: string;
      email: string;
      passwordHash: string;
      displayName: string;
      signupCoins: number;
    }) {
      const { id, email, passwordHash, displayName, signupCoins } = input;
      return prisma.user.create({
        data: {
          id,
          email,
          passwordHash,
          displayName,
          profile: { create: { coins: signupCoins } },
          preferences: { create: {} },
          ledgerEntries: {
            create: [
              {
                currency: 'coins',
                amount: signupCoins,
                source: 'signup_bonus',
                sourceId: 'signup',
                idempotencyKey: `signup:${id}`,
                balanceAfter: signupCoins,
              },
            ],
          },
        },
        include: { profile: true },
      });
    },

    createRefreshToken(input: {
      userId: string;
      tokenHash: string;
      familyId: string;
      expiresAt: Date;
    }) {
      return prisma.refreshToken.create({ data: input });
    },

    findRefreshTokenByHash(tokenHash: string) {
      return prisma.refreshToken.findUnique({ where: { tokenHash } });
    },

    rotateRefreshToken(input: { oldId: string; newTokenId: string }) {
      return prisma.refreshToken.update({
        where: { id: input.oldId },
        data: { revokedAt: new Date(), replacedByTokenId: input.newTokenId },
      });
    },

    revokeFamily(familyId: string) {
      return prisma.refreshToken.updateMany({
        where: { familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    revokeToken(id: string) {
      return prisma.refreshToken.updateMany({
        where: { id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },
  };
}

export type AuthRepository = ReturnType<typeof createAuthRepository>;
