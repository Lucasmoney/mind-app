# MIND API

Backend do MIND: **Fastify 5 + TypeScript + Prisma 7 + PostgreSQL 17**, organizado em
camadas (`routes → services → repositories`) e apoiado no domínio puro de
[`@mind/core`](../../packages/core).

Toda a economia (XP, moedas, missões) roda **no servidor**: o app nunca envia quanto
ganhou, apenas a ação que realizou. O servidor valida a ação, aplica as regras do
`@mind/core` e grava um `LedgerEntry` com chave de idempotência única.

---

## Arquitetura

```
services/api
├── prisma/
│   ├── schema.prisma          # 36 modelos, enums, índices, cascatas
│   ├── migrations/            # migração SQL inicial
│   └── seed.ts                # catálogo demo + conta demo + missões do dia
├── src/
│   ├── app.ts                 # composição (buildApp), handlers de erro, plugins
│   ├── server.ts              # bootstrap + shutdown gracioso
│   ├── config.ts              # configuração central (Zod), única leitura de process.env
│   ├── prisma.ts              # PrismaClient com driver adapter (@prisma/adapter-pg)
│   ├── plugins/auth.ts        # JWT de access token + preHandler `authenticate`
│   ├── lib/                   # erros, senha (Argon2id), tokens, tempo, ownership, legendas
│   ├── providers/
│   │   ├── youtube.ts         # YouTube Data API v3 oficial (só com YOUTUBE_API_KEY)
│   │   └── ai/                # adapters OpenAI-compatível / Anthropic / Gemini
│   └── modules/<domínio>/     # auth, me, videos, progress, library, knowledge,
│                              # quiz, missions, economy, shop, ai, transcripts, music
│                              # cada um com routes / service / repository / schemas
└── test/
    ├── unit/                  # sem banco
    └── integration/           # Postgres real, condicionais a TEST_DATABASE_URL
```

Regras aplicadas em todo módulo:

- `request.userId` (do JWT) é a **única** fonte de identidade. `userId` no corpo ou na
  query é ignorado.
- Toda consulta por id filtra por `userId`; um recurso de outro usuário responde
  **404** (nunca 403, que confirmaria a existência do id).
- Erros seguem `{ "error": { "code", "message", "details"? } }`.

## Como rodar

Pré-requisitos: Node 22+, Docker.

```powershell
# 1. Banco (Postgres 17 + volume + healthcheck; cria mind e mind_test)
cd services/api
docker compose up -d

# 2. Configuração
Copy-Item .env.example .env
#    edite JWT_ACCESS_SECRET (ex.: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# 3. Dependências (na raiz do monorepo)
npm.cmd install --workspace @mind/api

# 4. Schema + dados
npx.cmd prisma migrate dev      # ou: npm.cmd run db:migrate -w @mind/api
npm.cmd run db:seed -w @mind/api

# 5. Servidor
npm.cmd run dev -w @mind/api    # http://localhost:3000

# 6. Confirmar
Invoke-RestMethod http://localhost:3000/health
```

No Windows use sempre `npm.cmd` / `npx.cmd` (a execution policy bloqueia os `.ps1`).

### Conta demo

Criada pelo seed, **apenas para desenvolvimento**:

- e-mail: `demo@mind.app`
- senha: `MindDemo123!`

## Variáveis de ambiente

Tudo é opcional exceto o banco e o segredo JWT. Chaves nunca vão para o app.

| Variável | Obrigatória | Efeito quando ausente |
| --- | --- | --- |
| `DATABASE_URL` | sim | a API não inicia |
| `JWT_ACCESS_SECRET` (≥ 32 chars) | sim | a API não inicia |
| `PORT`, `HOST`, `CORS_ORIGIN` | não | `3000`, `0.0.0.0`, `*` |
| `ACCESS_TOKEN_TTL_SECONDS` | não | 900 (15 min) |
| `REFRESH_TOKEN_TTL_DAYS` | não | 30 |
| `YOUTUBE_API_KEY` | não | catálogo demo + `setupRequired` em `/v1/videos` |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`) | não | `/v1/ai/*` responde 503 `provider_not_configured` com `setupHint` |
| `AI_PROVIDER`, `*_MODEL`, `OPENAI_BASE_URL` | não | primeiro provedor configurado; modelos padrão documentados em `src/config.ts` |

## Rotas principais

Todas exigem `Authorization: Bearer <accessToken>`, exceto `/health` e `/v1/auth/*`
(que têm rate limit).

| Prefixo | O que faz |
| --- | --- |
| `GET /health` | estado real do processo + `SELECT 1` no banco |
| `/v1/auth` | `register`, `login`, `refresh` (rotativo), `logout`, `me` |
| `/v1/me` | perfil, `GET/PUT /preferences`, `GET /export` (JSON), `DELETE /` (apaga tudo em cascata) |
| `/v1/videos` | busca no YouTube oficial (com chave) ou catálogo demo; `GET /recommended` usa o motor do core |
| `/v1/progress`, `/v1/history` | upsert de progresso e histórico de reprodução |
| `/v1/library` | salvos, coleções, anotações, resumos e mapas mentais |
| `/v1/knowledge` | árvore, níveis por categoria, conceitos, conexões (aceitas/sugeridas/rejeitadas), evidências |
| `/v1/quiz` | quiz do usuário, tentativas com correção do core |
| `/v1/missions` | listar/gerar diárias e semanais, avançar por ação verificada, resgatar (uma vez) |
| `/v1/economy` | saldo, extrato, recompensa idempotente, compra de item, resgate de recompensa pessoal |
| `/v1/shop` | catálogo de equipamentos/mascotes, inventário, equipar, recompensas pessoais CRUD |
| `/v1/ai` | summary, explain, chat, mindmap, quiz, apply-today, compare, usage |
| `/v1/transcripts` | upload/parse de SRT/VTT do usuário (nunca baixa legenda de terceiros) |
| `/v1/music` | catálogo local/licenciado e playlists — **não existe YouTube Music** |

## Autenticação

- **Access token**: JWT curto (15 min por padrão).
- **Refresh token**: string aleatória de 32 bytes; o banco guarda apenas o SHA-256.
  Cada refresh **rotaciona** o token. Reuso de um token já rotacionado revoga a
  família inteira (`refresh_reuse_detected`).
- Senhas com **Argon2id** (parâmetros mínimos recomendados pela OWASP).

## Economia no servidor

- `creditReward` do `@mind/core` decide o valor; a API só valida a evidência.
- Recompensa por vídeo exige progresso real: ≥ 90% assistido e ≥ 30 s em primeiro
  plano (segundo plano não paga).
- `LedgerEntry.idempotencyKey` é único: duas requisições iguais nunca pagam duas vezes.
- Limites diários de XP/moedas e de recompensas por vídeo vêm do core.
- Compra usa `UPDATE ... WHERE coins >= preço` (atômico): o saldo nunca fica negativo.
- Missão resgatada grava o `claimedAt` e entradas de ledger com chave única: o segundo
  resgate responde 409.

## IA

Adapters em `src/providers/ai`: OpenAI-compatível, Anthropic e Gemini. As chaves vêm
somente do ambiente do servidor. A saída do modelo é **não confiável**: ela é
validada pelos parsers do `@mind/core` (`parseSummaryContent`, `parseMindMapDraft`,
`parseQuizDraft`, `parseApplyTodayPlan`, `parseChatAnswer`, `parseCompareResult`)
antes de ser persistida. Cada chamada grava `AiUsage` (tokens/status). Sem
transcrição utilizável a resposta é 422 `transcript_unavailable`; sem provedor, 503
`provider_not_configured` com `setupHint`.

## YouTube

Somente a **Data API v3 oficial** com `YOUTUBE_API_KEY` (metadados) e reprodução por
**embed oficial**. Não há download, scraping, remoção de anúncios nem extração de
legendas de terceiros. Sem a chave, a API devolve o catálogo demo (`isDemo: true`) e
`setupRequired`.

## Testes

```powershell
# Unitários (sem banco)
npm.cmd run test -w @mind/api

# Integração (Postgres real)
$env:TEST_DATABASE_URL="postgresql://mind:mind@localhost:5432/mind_test?schema=public"
$env:DATABASE_URL=$env:TEST_DATABASE_URL
npx.cmd prisma migrate deploy   # prepara o banco de teste
Remove-Item Env:DATABASE_URL
npm.cmd run test -w @mind/api
```

Sem `TEST_DATABASE_URL` os testes de integração são **pulados** (`describe.skip`),
nunca simulados.

Cobertura atual:

- **Unitários**: ownership, tokens de refresh, períodos de missão, configuração e
  resolução de provedor de IA (sem chave → sem provedor), parsing de legendas,
  regras de economia sobre o core, extração de JSON da saída do modelo, cálculo de
  conclusão de vídeo, mapeamento de preferências.
- **Integração**: registro/login/refresh com detecção de reuso, logout, exclusão de
  conta, isolamento entre usuários (notas, coleções, progresso, missões, recompensas,
  conversas de IA), recompensa idempotente (inclusive em concorrência), recusa de
  vídeo incompleto/em segundo plano, resgate único de missão, geração idempotente de
  missões, compra sem saldo negativo, resgate idempotente, estados não configurados
  (YouTube demo, IA sem provedor, transcrição ausente), upload de SRT/VTT, `/health`.

## O que depende de credenciais

| Recurso | Estado neste repositório |
| --- | --- |
| Busca/metadados do YouTube | implementado; precisa de `YOUTUBE_API_KEY` para dados reais |
| Legenda oficial de vídeo de terceiros | indisponível por design (exige OAuth do dono; não implementado) |
| IA (resumo, chat, mapa, quiz…) | implementada; precisa de uma chave de provedor |
| Música | catálogo local/licenciado; sem API do YouTube Music (não existe) |
| Supabase gerenciado | alternativa documentada em [`../../supabase/README.md`](../../supabase/README.md) |

## Notas de implementação

- Prisma 7 é engine-free: a conexão usa `@prisma/adapter-pg` e a URL fica em
  `prisma.config.ts` (não no schema).
- O servidor roda TypeScript via `tsx` (workspace interno); o typecheck é
  `tsc --noEmit`.
