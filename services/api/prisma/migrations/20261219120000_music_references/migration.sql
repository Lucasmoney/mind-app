-- CreateEnum
CREATE TYPE "MusicReferenceSource" AS ENUM ('external_youtube_music');

-- CreateTable
CREATE TABLE "music_references" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT,
    "url" TEXT NOT NULL,
    "source" "MusicReferenceSource" NOT NULL DEFAULT 'external_youtube_music',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "music_references_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "music_references_userId_createdAt_idx" ON "music_references"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "music_references" ADD CONSTRAINT "music_references_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
