-- Phase 2 schema parity & RLS for Supabase
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "videoCount" INTEGER;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "likeCount" INTEGER;

CREATE TABLE IF NOT EXISTS public.google_connections (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL UNIQUE REFERENCES public.users("id") ON DELETE CASCADE,
  "googleChannelId" TEXT,
  "googleChannelTitle" TEXT,
  "googleChannelAvatar" TEXT,
  "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "encryptedAccessToken" TEXT NOT NULL,
  "encryptedRefreshToken" TEXT,
  "expiresAt" TIMESTAMPTZ,
  "connectedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.google_connections ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'google_connections' AND policyname = 'google_connections_owner'
  ) THEN
    CREATE POLICY google_connections_owner ON public.google_connections
      USING ("userId" = auth.uid()::text)
      WITH CHECK ("userId" = auth.uid()::text);
  END IF;
END $$;
