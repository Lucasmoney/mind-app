-- Google/YouTube OAuth schema parity & RLS for Supabase.
-- Tokens are stored only as AES-256-GCM ciphertext ("v1:iv:tag:ciphertext").

CREATE TABLE IF NOT EXISTS public.google_accounts (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL UNIQUE REFERENCES public.users("id") ON DELETE CASCADE,
  "googleUserId" TEXT,
  "email" TEXT,
  "accessTokenEnc" TEXT,
  "refreshTokenEnc" TEXT,
  "scope" TEXT,
  "tokenExpiresAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.oauth_states (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "state" TEXT NOT NULL UNIQUE,
  "userId" TEXT NOT NULL REFERENCES public.users("id") ON DELETE CASCADE,
  "codeVerifier" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "expiresAt" TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS "oauth_states_expiresAt_idx" ON public.oauth_states("expiresAt");

ALTER TABLE public.google_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'google_accounts' AND policyname = 'google_accounts_owner'
  ) THEN
    CREATE POLICY google_accounts_owner ON public.google_accounts
      USING ("userId" = auth.uid()::text)
      WITH CHECK ("userId" = auth.uid()::text);
  END IF;
END $$;

-- oauth_states: no client policy on purpose. Only the server (service role)
-- reads or writes pending states; the verifier must never reach the app.
