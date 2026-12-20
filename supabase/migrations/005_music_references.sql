-- External YouTube Music references (owner-scoped with RLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MusicReferenceSource') THEN
    CREATE TYPE public."MusicReferenceSource" AS ENUM ('external_youtube_music');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.music_references (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES public.users("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "artist" TEXT,
  "url" TEXT NOT NULL,
  "source" public."MusicReferenceSource" NOT NULL DEFAULT 'external_youtube_music',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "music_references_userId_createdAt_idx"
  ON public.music_references ("userId", "createdAt");

ALTER TABLE public.music_references ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'music_references' AND policyname = 'music_references_owner'
  ) THEN
    CREATE POLICY music_references_owner ON public.music_references
      USING ("userId" = auth.uid()::text)
      WITH CHECK ("userId" = auth.uid()::text);
  END IF;
END $$;
