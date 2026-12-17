# Supabase (alternativa gerenciada)

O backend **Prisma + Fastify** em [`services/api`](../services/api) é a implementação
principal do MIND. Esta pasta existe para quem preferir rodar o mesmo schema num
projeto Supabase gerenciado (Auth + Data API + RLS).

## O que tem aqui

- `migrations/001_init.sql`: espelho exato do schema Prisma
  (`services/api/prisma/schema.prisma`) mais **Row Level Security habilitado em
  todas as 36 tabelas**, com políticas por `auth.uid()`.

## Regras de segurança embutidas no SQL

- Tabelas de dono (`userId`): `USING ("userId" = auth.uid()::text)` e o mesmo
  `WITH CHECK` (não dá para ler nem escrever linha de outra pessoa).
- Tabelas filhas (`mind_map_nodes`, `quiz_questions`, `ai_messages`,
  `playlist_items`, `collection_items`): só via `EXISTS` na tabela pai do usuário.
- Catálogo global (`channels`, `videos`, `equipment`, `pets`, `music_tracks`):
  leitura para autenticados, escrita nenhuma (só o backend/service role escreve).
- `anon` não recebe nenhum privilégio.

## Como aplicar

```bash
# Supabase CLI
supabase link --project-ref <ref>
supabase db push
```

ou cole o conteúdo de `001_init.sql` no SQL Editor do painel.

## Mapeamento de identidade

Quando o schema roda sob Supabase Auth, a linha em `public.users` de cada pessoa
precisa ter `id = auth.uid()` (uuid). Crie essa linha no backend (service role) no
primeiro login ou com um trigger de `auth.users`. O SQL de políticas compara
`auth.uid()::text` com as colunas `TEXT` do schema Prisma.

## Chaves (nunca no app)

```dotenv
# app (público)
EXPO_PUBLIC_SUPABASE_URL=https://<projeto>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...

# backend (secreto)
SUPABASE_URL=https://<projeto>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
```

A **secret key ignora RLS** (`service_role`): só no servidor. A chave publishable
pode ir no app, mas todas as consultas dela passam pelas políticas acima.

> Se o app falar direto com o Supabase, RLS é a única barreira: teste as políticas
> (`supabase test db`) antes de abrir a Data API.
