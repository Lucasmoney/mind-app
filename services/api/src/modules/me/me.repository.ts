import type { PrismaClient } from '@prisma/client';

export function createMeRepository(prisma: PrismaClient) {
  return {
    findUser(id: string) {
      return prisma.user.findUnique({ where: { id }, include: { profile: true } });
    },

    updateUser(id: string, data: { displayName?: string }) {
      return prisma.user.update({ where: { id }, data, include: { profile: true } });
    },

    findPreferences(userId: string) {
      return prisma.userPreferences.findUnique({ where: { userId } });
    },

    upsertPreferences(userId: string, data: Record<string, unknown>) {
      return prisma.userPreferences.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
    },

    deleteUser(id: string) {
      return prisma.user.delete({ where: { id } });
    },

    /** Everything exported must belong to the user; secrets are never selected. */
    async collectExport(userId: string) {
      const [
        user,
        preferences,
        savedVideos,
        progress,
        collections,
        notes,
        summaries,
        mindMaps,
        concepts,
        connections,
        quizzes,
        attempts,
        missions,
        ledger,
        inventory,
        rewards,
        redemptions,
        levels,
        conversations,
        usage,
        playlists,
        transcripts,
        evidence,
      ] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            displayName: true,
            createdAt: true,
            profile: true,
          },
        }),
        prisma.userPreferences.findUnique({ where: { userId } }),
        prisma.savedVideo.findMany({ where: { userId }, orderBy: { savedAt: 'desc' } }),
        prisma.watchProgress.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
        prisma.collection.findMany({ where: { userId }, include: { items: true } }),
        prisma.note.findMany({ where: { userId } }),
        prisma.summary.findMany({ where: { userId } }),
        prisma.mindMap.findMany({ where: { userId }, include: { nodes: true } }),
        prisma.knowledgeConcept.findMany({ where: { userId } }),
        prisma.knowledgeConnection.findMany({ where: { userId } }),
        prisma.quiz.findMany({ where: { userId }, include: { questions: true } }),
        prisma.quizAttempt.findMany({ where: { userId } }),
        prisma.mission.findMany({ where: { userId } }),
        prisma.ledgerEntry.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
        prisma.inventoryItem.findMany({ where: { userId } }),
        prisma.personalReward.findMany({ where: { userId } }),
        prisma.rewardRedemption.findMany({ where: { userId } }),
        prisma.knowledgeLevel.findMany({ where: { userId } }),
        prisma.aiConversation.findMany({
          where: { userId },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        }),
        prisma.aiUsage.findMany({ where: { userId } }),
        prisma.playlist.findMany({ where: { userId }, include: { items: true } }),
        prisma.transcript.findMany({ where: { userId } }),
        prisma.learningEvidence.findMany({ where: { userId } }),
      ]);

      return {
        exportedAt: new Date().toISOString(),
        format: 'mind-export-v1',
        user,
        preferences,
        savedVideos,
        watchProgress: progress,
        collections,
        notes,
        summaries,
        mindMaps,
        knowledgeConcepts: concepts,
        knowledgeConnections: connections,
        quizzes,
        quizAttempts: attempts,
        missions,
        ledgerEntries: ledger,
        inventory,
        personalRewards: rewards,
        rewardRedemptions: redemptions,
        knowledgeLevels: levels,
        aiConversations: conversations,
        aiUsage: usage,
        playlists,
        transcripts,
        learningEvidence: evidence,
      };
    },
  };
}

export type MeRepository = ReturnType<typeof createMeRepository>;
