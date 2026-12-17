-- CreateEnum
CREATE TYPE "ContentKind" AS ENUM ('educational', 'reflection', 'documentary', 'tutorial', 'analysis', 'class', 'interview', 'entertainment', 'gameplay', 'music');

-- CreateEnum
CREATE TYPE "SavedList" AS ENUM ('favorites', 'watch_later', 'history');

-- CreateEnum
CREATE TYPE "SummaryMode" AS ENUM ('short', 'detailed', 'beginner', 'deep');

-- CreateEnum
CREATE TYPE "TranscriptSource" AS ENUM ('official', 'user_provided', 'unavailable');

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('suggested', 'accepted', 'rejected');

-- CreateEnum
CREATE TYPE "ConnectionCreator" AS ENUM ('user', 'ai');

-- CreateEnum
CREATE TYPE "MissionKind" AS ENUM ('daily', 'weekly', 'challenge', 'custom', 'ai', 'video');

-- CreateEnum
CREATE TYPE "MissionMetric" AS ENUM ('watch_educational', 'watch_documentary', 'explore_category', 'note', 'mindmap', 'quiz', 'apply', 'project', 'concept', 'any_learning');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('xp', 'coins');

-- CreateEnum
CREATE TYPE "LedgerSource" AS ENUM ('watch_educational', 'watch_documentary', 'watch_philosophy', 'watch_entertainment', 'note', 'mindmap', 'quiz', 'apply', 'project', 'mission', 'purchase', 'redeem', 'admin_adjustment', 'signup_bonus');

-- CreateEnum
CREATE TYPE "Rarity" AS ENUM ('common', 'uncommon', 'rare', 'epic', 'legendary');

-- CreateEnum
CREATE TYPE "EquipmentSlot" AS ENUM ('head', 'armor', 'cape', 'weapon', 'shield', 'ring', 'amulet');

-- CreateEnum
CREATE TYPE "InventoryKind" AS ENUM ('equipment', 'pet', 'egg', 'potion', 'cosmetic');

-- CreateEnum
CREATE TYPE "QuizSource" AS ENUM ('ai', 'user', 'demo');

-- CreateEnum
CREATE TYPE "QuizQuestionType" AS ENUM ('multiple_choice', 'true_false', 'open');

-- CreateEnum
CREATE TYPE "MindMapSource" AS ENUM ('ai', 'user');

-- CreateEnum
CREATE TYPE "AiTask" AS ENUM ('summary', 'explain', 'mindmap', 'chat', 'quiz', 'apply_today', 'compare');

-- CreateEnum
CREATE TYPE "AiStatus" AS ENUM ('ok', 'error', 'rate_limited');

-- CreateEnum
CREATE TYPE "AiRole" AS ENUM ('user', 'assistant', 'system');

-- CreateEnum
CREATE TYPE "MusicSource" AS ENUM ('local', 'licensed', 'user');

-- CreateEnum
CREATE TYPE "EvidenceKind" AS ENUM ('quiz', 'note', 'explanation', 'concept', 'project', 'application');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedByTokenId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "avatarSeed" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "coins" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL DEFAULT 'Iniciante',
    "equipped" JSONB NOT NULL DEFAULT '{}',
    "activePetId" TEXT,
    "knowledgeApplied" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "favoriteCategoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hiddenCategoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hiddenChannelIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "blockedKeywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "trustedChannelIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hideShorts" BOOLEAN NOT NULL DEFAULT false,
    "hideKids" BOOLEAN NOT NULL DEFAULT true,
    "prioritizeEducational" BOOLEAN NOT NULL DEFAULT true,
    "reduceEntertainment" BOOLEAN NOT NULL DEFAULT false,
    "mix" JSONB NOT NULL DEFAULT '{"knowledge":65,"discovery":25,"entertainment":10}',
    "autoplay" BOOLEAN NOT NULL DEFAULT false,
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "reminderHour" INTEGER,
    "theme" TEXT NOT NULL DEFAULT 'dark',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channels" (
    "id" TEXT NOT NULL,
    "youtubeId" TEXT,
    "name" TEXT NOT NULL,
    "handle" TEXT,
    "description" TEXT,
    "avatarSeed" TEXT,
    "subscriberCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "videos" (
    "id" TEXT NOT NULL,
    "youtubeId" TEXT,
    "title" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "channelName" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "durationSeconds" INTEGER NOT NULL,
    "categoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "kind" "ContentKind" NOT NULL DEFAULT 'educational',
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "viewCount" INTEGER,
    "isShort" BOOLEAN NOT NULL DEFAULT false,
    "isKids" BOOLEAN NOT NULL DEFAULT false,
    "clickbaitScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "language" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watch_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "positionSeconds" INTEGER NOT NULL DEFAULT 0,
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "foregroundSeconds" INTEGER NOT NULL DEFAULT 0,
    "backgroundSeconds" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "watch_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_videos" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "list" "SavedList" NOT NULL DEFAULT 'favorites',
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_items" (
    "id" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "videoId" TEXT,
    "conceptId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "summaries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "mode" "SummaryMode" NOT NULL,
    "content" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "basedOnTranscript" BOOLEAN NOT NULL DEFAULT true,
    "transcriptSource" "TranscriptSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mind_maps" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT,
    "title" TEXT NOT NULL,
    "source" "MindMapSource" NOT NULL DEFAULT 'user',
    "edges" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mind_maps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mind_map_nodes" (
    "id" TEXT NOT NULL,
    "mindMapId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "note" TEXT,
    "parentId" TEXT,
    "x" DOUBLE PRECISION,
    "y" DOUBLE PRECISION,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mind_map_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_concepts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "origin" TEXT,
    "categoryId" TEXT,
    "videoIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_concepts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_connections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromConceptId" TEXT NOT NULL,
    "toConceptId" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "status" "ConnectionStatus" NOT NULL DEFAULT 'suggested',
    "createdBy" "ConnectionCreator" NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_evidence" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "kind" "EvidenceKind" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_levels" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "evidencePoints" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quizzes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT,
    "title" TEXT NOT NULL,
    "source" "QuizSource" NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quizzes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "type" "QuizQuestionType" NOT NULL,
    "prompt" TEXT NOT NULL,
    "explanation" TEXT NOT NULL DEFAULT '',
    "timestampSeconds" INTEGER,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "correctOptionIndex" INTEGER,
    "correct" BOOLEAN,
    "expectedIdeas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "missions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "kind" "MissionKind" NOT NULL,
    "metric" "MissionMetric" NOT NULL,
    "target" INTEGER NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "xpReward" INTEGER NOT NULL DEFAULT 0,
    "coinReward" INTEGER NOT NULL DEFAULT 0,
    "periodKey" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "claimedAt" TIMESTAMP(3),
    "sourceVideoId" TEXT,
    "progressContexts" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "missions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mission_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "metric" "MissionMetric" NOT NULL,
    "amount" INTEGER NOT NULL,
    "categoryId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currency" "Currency" NOT NULL,
    "amount" INTEGER NOT NULL,
    "source" "LedgerSource" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slot" "EquipmentSlot" NOT NULL,
    "rarity" "Rarity" NOT NULL DEFAULT 'common',
    "description" TEXT NOT NULL,
    "priceCoins" INTEGER NOT NULL,
    "artKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "species" TEXT NOT NULL,
    "rarity" "Rarity" NOT NULL DEFAULT 'common',
    "description" TEXT NOT NULL,
    "priceCoins" INTEGER NOT NULL,
    "artKey" TEXT NOT NULL,
    "evolvesTo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "InventoryKind" NOT NULL,
    "equipmentId" TEXT,
    "petId" TEXT,
    "sku" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "equipped" BOOLEAN NOT NULL DEFAULT false,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_rewards" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "costCoins" INTEGER NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'gift',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_rewards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_redemptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rewardId" TEXT,
    "rewardTitle" TEXT NOT NULL,
    "costCoins" INTEGER NOT NULL,
    "idempotencyKey" TEXT,
    "redeemedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reward_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT,
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "AiRole" NOT NULL,
    "content" TEXT NOT NULL,
    "references" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "task" "AiTask" NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DECIMAL(12,6),
    "status" "AiStatus" NOT NULL DEFAULT 'ok',
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcripts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "source" "TranscriptSource" NOT NULL DEFAULT 'user_provided',
    "language" TEXT,
    "segments" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transcripts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music_tracks" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "album" TEXT,
    "durationSeconds" INTEGER NOT NULL,
    "artworkSeed" TEXT NOT NULL,
    "audioUri" TEXT NOT NULL,
    "source" "MusicSource" NOT NULL DEFAULT 'local',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "music_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "playlists" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "system" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "playlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "playlist_items" (
    "id" TEXT NOT NULL,
    "playlistId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playlist_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_createdAt_idx" ON "refresh_tokens"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "refresh_tokens_familyId_idx" ON "refresh_tokens"("familyId");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_userId_key" ON "profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_userId_key" ON "user_preferences"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "channels_youtubeId_key" ON "channels"("youtubeId");

-- CreateIndex
CREATE UNIQUE INDEX "videos_youtubeId_key" ON "videos"("youtubeId");

-- CreateIndex
CREATE INDEX "videos_kind_idx" ON "videos"("kind");

-- CreateIndex
CREATE INDEX "videos_isDemo_idx" ON "videos"("isDemo");

-- CreateIndex
CREATE INDEX "watch_progress_userId_updatedAt_idx" ON "watch_progress"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "watch_progress_userId_videoId_key" ON "watch_progress"("userId", "videoId");

-- CreateIndex
CREATE INDEX "saved_videos_userId_savedAt_idx" ON "saved_videos"("userId", "savedAt");

-- CreateIndex
CREATE UNIQUE INDEX "saved_videos_userId_videoId_list_key" ON "saved_videos"("userId", "videoId", "list");

-- CreateIndex
CREATE INDEX "collections_userId_createdAt_idx" ON "collections"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "collection_items_collectionId_position_idx" ON "collection_items"("collectionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "collection_items_collectionId_videoId_key" ON "collection_items"("collectionId", "videoId");

-- CreateIndex
CREATE UNIQUE INDEX "collection_items_collectionId_conceptId_key" ON "collection_items"("collectionId", "conceptId");

-- CreateIndex
CREATE INDEX "notes_userId_createdAt_idx" ON "notes"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "notes_userId_videoId_idx" ON "notes"("userId", "videoId");

-- CreateIndex
CREATE INDEX "summaries_userId_videoId_createdAt_idx" ON "summaries"("userId", "videoId", "createdAt");

-- CreateIndex
CREATE INDEX "mind_maps_userId_createdAt_idx" ON "mind_maps"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "mind_map_nodes_mindMapId_idx" ON "mind_map_nodes"("mindMapId");

-- CreateIndex
CREATE INDEX "knowledge_concepts_userId_createdAt_idx" ON "knowledge_concepts"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "knowledge_concepts_userId_categoryId_idx" ON "knowledge_concepts"("userId", "categoryId");

-- CreateIndex
CREATE INDEX "knowledge_connections_userId_status_idx" ON "knowledge_connections"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_connections_userId_fromConceptId_toConceptId_key" ON "knowledge_connections"("userId", "fromConceptId", "toConceptId");

-- CreateIndex
CREATE INDEX "learning_evidence_userId_categoryId_idx" ON "learning_evidence"("userId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "learning_evidence_userId_kind_sourceId_key" ON "learning_evidence"("userId", "kind", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_levels_userId_categoryId_key" ON "knowledge_levels"("userId", "categoryId");

-- CreateIndex
CREATE INDEX "quizzes_userId_createdAt_idx" ON "quizzes"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "quiz_questions_quizId_position_idx" ON "quiz_questions"("quizId", "position");

-- CreateIndex
CREATE INDEX "quiz_attempts_userId_completedAt_idx" ON "quiz_attempts"("userId", "completedAt");

-- CreateIndex
CREATE INDEX "missions_userId_kind_periodKey_idx" ON "missions"("userId", "kind", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "missions_userId_key_key" ON "missions"("userId", "key");

-- CreateIndex
CREATE INDEX "mission_progress_userId_occurredAt_idx" ON "mission_progress"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "mission_progress_missionId_idx" ON "mission_progress"("missionId");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_idempotencyKey_key" ON "ledger_entries"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ledger_entries_userId_createdAt_idx" ON "ledger_entries"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ledger_entries_userId_currency_createdAt_idx" ON "ledger_entries"("userId", "currency", "createdAt");

-- CreateIndex
CREATE INDEX "inventory_items_userId_kind_idx" ON "inventory_items"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_items_userId_equipmentId_key" ON "inventory_items"("userId", "equipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_items_userId_petId_key" ON "inventory_items"("userId", "petId");

-- CreateIndex
CREATE INDEX "personal_rewards_userId_createdAt_idx" ON "personal_rewards"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "reward_redemptions_idempotencyKey_key" ON "reward_redemptions"("idempotencyKey");

-- CreateIndex
CREATE INDEX "reward_redemptions_userId_redeemedAt_idx" ON "reward_redemptions"("userId", "redeemedAt");

-- CreateIndex
CREATE INDEX "ai_conversations_userId_createdAt_idx" ON "ai_conversations"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ai_messages_conversationId_createdAt_idx" ON "ai_messages"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "ai_usage_userId_createdAt_idx" ON "ai_usage"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "transcripts_userId_videoId_key" ON "transcripts"("userId", "videoId");

-- CreateIndex
CREATE INDEX "playlists_userId_createdAt_idx" ON "playlists"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "playlist_items_playlistId_position_idx" ON "playlist_items"("playlistId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "playlist_items_playlistId_trackId_key" ON "playlist_items"("playlistId", "trackId");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_progress" ADD CONSTRAINT "watch_progress_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_videos" ADD CONSTRAINT "saved_videos_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_videos" ADD CONSTRAINT "saved_videos_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collections" ADD CONSTRAINT "collections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_items" ADD CONSTRAINT "collection_items_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "knowledge_concepts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summaries" ADD CONSTRAINT "summaries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summaries" ADD CONSTRAINT "summaries_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mind_maps" ADD CONSTRAINT "mind_maps_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mind_maps" ADD CONSTRAINT "mind_maps_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mind_map_nodes" ADD CONSTRAINT "mind_map_nodes_mindMapId_fkey" FOREIGN KEY ("mindMapId") REFERENCES "mind_maps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_concepts" ADD CONSTRAINT "knowledge_concepts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_connections" ADD CONSTRAINT "knowledge_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_connections" ADD CONSTRAINT "knowledge_connections_fromConceptId_fkey" FOREIGN KEY ("fromConceptId") REFERENCES "knowledge_concepts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_connections" ADD CONSTRAINT "knowledge_connections_toConceptId_fkey" FOREIGN KEY ("toConceptId") REFERENCES "knowledge_concepts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_evidence" ADD CONSTRAINT "learning_evidence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_levels" ADD CONSTRAINT "knowledge_levels_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions" ADD CONSTRAINT "missions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_progress" ADD CONSTRAINT "mission_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_progress" ADD CONSTRAINT "mission_progress_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_petId_fkey" FOREIGN KEY ("petId") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_rewards" ADD CONSTRAINT "personal_rewards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_redemptions" ADD CONSTRAINT "reward_redemptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_redemptions" ADD CONSTRAINT "reward_redemptions_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "personal_rewards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playlists" ADD CONSTRAINT "playlists_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playlist_items" ADD CONSTRAINT "playlist_items_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playlist_items" ADD CONSTRAINT "playlist_items_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "music_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ==========================================================================
-- Row Level Security (Supabase managed alternative)
-- ==========================================================================
-- Every exposed table has RLS enabled. Policies are expressed with auth.uid():
-- the JWT of the signed-in Supabase user. The backend (service role) bypasses
-- RLS by design; the mobile app never holds the service key.
--
-- When this schema runs under Supabase Auth, "users"."id" must equal
-- auth.uid() (create the row from the backend or a signup trigger).

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

-- users: a person sees and edits only their own row.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_select_own" ON "users" FOR SELECT TO authenticated USING ("id" = auth.uid()::text);
CREATE POLICY "users_insert_own" ON "users" FOR INSERT TO authenticated WITH CHECK ("id" = auth.uid()::text);
CREATE POLICY "users_update_own" ON "users" FOR UPDATE TO authenticated USING ("id" = auth.uid()::text) WITH CHECK ("id" = auth.uid()::text);
CREATE POLICY "users_delete_own" ON "users" FOR DELETE TO authenticated USING ("id" = auth.uid()::text);

ALTER TABLE "refresh_tokens" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "refresh_tokens_owner" ON "refresh_tokens" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_owner" ON "profiles" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "user_preferences" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_preferences_owner" ON "user_preferences" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "watch_progress" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "watch_progress_owner" ON "watch_progress" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "saved_videos" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saved_videos_owner" ON "saved_videos" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "collections" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collections_owner" ON "collections" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "notes" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notes_owner" ON "notes" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "summaries" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "summaries_owner" ON "summaries" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "mind_maps" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mind_maps_owner" ON "mind_maps" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "knowledge_concepts" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "knowledge_concepts_owner" ON "knowledge_concepts" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "knowledge_connections" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "knowledge_connections_owner" ON "knowledge_connections" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "learning_evidence" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_evidence_owner" ON "learning_evidence" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "knowledge_levels" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "knowledge_levels_owner" ON "knowledge_levels" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "quizzes" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quizzes_owner" ON "quizzes" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "quiz_attempts" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quiz_attempts_owner" ON "quiz_attempts" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "missions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "missions_owner" ON "missions" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "mission_progress" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mission_progress_owner" ON "mission_progress" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "ledger_entries" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ledger_entries_owner" ON "ledger_entries" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "inventory_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inventory_items_owner" ON "inventory_items" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "personal_rewards" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "personal_rewards_owner" ON "personal_rewards" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "reward_redemptions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reward_redemptions_owner" ON "reward_redemptions" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "ai_conversations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_conversations_owner" ON "ai_conversations" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_usage_owner" ON "ai_usage" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "transcripts" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "transcripts_owner" ON "transcripts" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);
ALTER TABLE "playlists" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "playlists_owner" ON "playlists" FOR ALL TO authenticated USING ("userId" = auth.uid()::text) WITH CHECK ("userId" = auth.uid()::text);

ALTER TABLE "mind_map_nodes" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mind_map_nodes_owner" ON "mind_map_nodes" FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM "mind_maps" p WHERE p."id" = "mind_map_nodes"."mindMapId" AND p."userId" = auth.uid()::text)) WITH CHECK (EXISTS (SELECT 1 FROM "mind_maps" p WHERE p."id" = "mind_map_nodes"."mindMapId" AND p."userId" = auth.uid()::text));
ALTER TABLE "quiz_questions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quiz_questions_owner" ON "quiz_questions" FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM "quizzes" p WHERE p."id" = "quiz_questions"."quizId" AND p."userId" = auth.uid()::text)) WITH CHECK (EXISTS (SELECT 1 FROM "quizzes" p WHERE p."id" = "quiz_questions"."quizId" AND p."userId" = auth.uid()::text));
ALTER TABLE "ai_messages" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_messages_owner" ON "ai_messages" FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM "ai_conversations" p WHERE p."id" = "ai_messages"."conversationId" AND p."userId" = auth.uid()::text)) WITH CHECK (EXISTS (SELECT 1 FROM "ai_conversations" p WHERE p."id" = "ai_messages"."conversationId" AND p."userId" = auth.uid()::text));
ALTER TABLE "playlist_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "playlist_items_owner" ON "playlist_items" FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM "playlists" p WHERE p."id" = "playlist_items"."playlistId" AND p."userId" = auth.uid()::text)) WITH CHECK (EXISTS (SELECT 1 FROM "playlists" p WHERE p."id" = "playlist_items"."playlistId" AND p."userId" = auth.uid()::text));
ALTER TABLE "collection_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collection_items_owner" ON "collection_items" FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM "collections" p WHERE p."id" = "collection_items"."collectionId" AND p."userId" = auth.uid()::text)) WITH CHECK (EXISTS (SELECT 1 FROM "collections" p WHERE p."id" = "collection_items"."collectionId" AND p."userId" = auth.uid()::text));

ALTER TABLE "channels" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "channels_read" ON "channels" FOR SELECT TO authenticated USING (true);
ALTER TABLE "videos" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "videos_read" ON "videos" FOR SELECT TO authenticated USING (true);
ALTER TABLE "equipment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipment_read" ON "equipment" FOR SELECT TO authenticated USING (true);
ALTER TABLE "pets" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pets_read" ON "pets" FOR SELECT TO authenticated USING (true);
ALTER TABLE "music_tracks" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "music_tracks_read" ON "music_tracks" FOR SELECT TO authenticated USING (true);
