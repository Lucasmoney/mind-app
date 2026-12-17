-- Remove the unused duplicate Google token table.
-- google_accounts (003_google.sql) is the single source of truth for tokens.
DROP TABLE IF EXISTS public.google_connections CASCADE;
