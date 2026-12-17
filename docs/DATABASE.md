# MIND — Banco de dados

## 1. Visão geral

- **PostgreSQL 17** em produção/desenvolvimento (`services/api/docker-compose.yml`).
- **Prisma 7** como ORM e ferramenta de migração (`services/api/prisma/schema.prisma`).
- **38 modelos** + enums, relações, cascatas e índices.
- Migração inicial em `services/api/prisma/migrations/`.
- Seed de demonstração em `services/api/prisma/seed.ts`.
- Alternativa gerenciada: `supabase/migrations/001_init.sql`, com RLS.

O celular guarda um **cache offline** em SQLite (`expo-sqlite/kv-store`, um documento JSON por store). O Postgres é a fonte de verdade quando há conta online. A sincronização automática entre os dois é parcial nesta versão (ver [STATUS.md](STATUS.md)).

## 2. Domínios e tabelas

### Identidade e sessão
| Tabela | Papel |
|---|---|
| `users` | Conta: e-mail único, hash Argon2id, nome |
| `refresh_tokens` | Token opaco hasheado, família, rotação, revogação |
| `profiles` | Nível, XP, moedas, título, equipados, mascote ativa |
| `user_preferences` | Categorias, filtros, mix, autoplay, lembretes |
| `google_accounts` | Tokens OAuth Google criptografados (AES-256-GCM) |
| `oauth_states` | State de uso único + PKCE, expira em 10 min |

### Conteúdo
| Tabela | Papel |
|---|---|
| `channels` | Canas do YouTube ou demo |
| `videos` | Metadados oficiais; `youtubeId` único quando real |
| `watch_progress` | Posição, conclusão, tempo em primeiro/segundo plano |
| `saved_videos` | Favoritos / assistir depois / histórico |
| `collections`, `collection_items` | Coleções de vídeos e conceitos |
| `transcripts` | SRT/VTT enviado pelo usuário ou transcrição oficial |

### Biblioteca e conhecimento
| Tabela | Papel |
|---|---|
| `notes` | Anotações, opcionalmente ligadas a vídeo |
| `summaries` | Resumo estruturado, modo, provedor, baseado em transcrição |
| `mind_maps`, `mind_map_nodes` | Mapas mentais e nós |
| `knowledge_concepts` | Conceitos do segundo cérebro |
| `knowledge_connections` | Ligações aceitas/sugeridas/rejeitadas |
| `learning_evidence` | Evidência única por tipo e origem |
| `knowledge_levels` | Nível por categoria |

### Quiz
`quizzes`, `quiz_questions`, `quiz_attempts`.

### Gamificação
| Tabela | Papel |
|---|---|
| `missions`, `mission_progress` | Missões e eventos de progresso |
| `ledger_entries` | Extrato de XP/moedas com `idempotencyKey` única |
| `equipment`, `pets` | Catálogo do RPG |
| `inventory_items` | Itens do usuário, equipados |
| `personal_rewards`, `reward_redemptions` | Recompensas reais definidas pelo usuário |

### IA e música
`ai_conversations`, `ai_messages`, `ai_usage`; `music_tracks`, `playlists`, `playlist_items`.

## 3. Relações principais

```mermaid
erDiagram
    USER ||--|| PROFILE : has
    USER ||--|| USER_PREFERENCES : has
    USER ||--o{ REFRESH_TOKEN : owns
    USER ||--o{ WATCH_PROGRESS : records
    USER ||--o{ SAVED_VIDEO : saves
    USER ||--o{ NOTE : writes
    USER ||--o{ SUMMARY : creates
    USER ||--o{ MIND_MAP : builds
    USER ||--o{ KNOWLEDGE_CONCEPT : keeps
    USER ||--o{ MISSION : receives
    USER ||--o{ LEDGER_ENTRY : owns
    USER ||--o{ INVENTORY_ITEM : owns
    USER ||--o{ AI_CONVERSATION : talks
    VIDEO ||--o{ WATCH_PROGRESS : tracked
    VIDEO ||--o{ SUMMARY : summarized
    MIND_MAP ||--o{ MIND_MAP_NODE : contains
    KNOWLEDGE_CONCEPT ||--o{ KNOWLEDGE_CONNECTION : from
    MISSION ||--o{ MISSION_PROGRESS : advances
    QUIZ ||--o{ QUIZ_QUESTION : contains
    QUIZ ||--o{ QUIZ_ATTEMPT : attempted
    PLAYLIST ||--o{ PLAYLIST_ITEM : contains
```

## 4. Invariantes verificadas no schema

- `users.email` é único; `profiles.userId` e `user_preferences.userId` são 1:1.
- `refresh_tokens.tokenHash` é único; a família (`familyId`) permite revogar todas as sessões derivadas de um token roubado.
- `ledger_entries.idempotencyKey` é **único**: a mesma ação nunca paga duas vezes.
- `missions` tem `@@unique([userId, key])`; `mission_progress` registra cada evento.
- `saved_videos` tem `@@unique([userId, videoId, list])`.
- `learning_evidence` tem `@@unique([userId, kind, sourceId])`; repetir o mesmo quiz não farma nível.
- `knowledge_levels` tem `@@unique([userId, categoryId])`.
- `knowledge_connections` tem `@@unique([userId, fromConceptId, toConceptId])`.
- Relações de propriedade usam `onDelete: Cascade`; conteúdo referenciado pode usar `SetNull` (ex.: nota que sobrevive ao vídeo).
- Índices por `userId + createdAt` para extrato, histórico e consultas paginadas.

## 5. Idempotência e concorrência

- Recompensa de vídeo: o serviço valida 90% + 30 s em primeiro plano e grava `LedgerEntry` com chave derivada de usuário/ação/conteúdo.
- Compra: `UPDATE ... WHERE coins >= preço` dentro de transação, e chave `purchase:<item>`; saldo nunca fica negativo.
- Missão: `claimedAt` + chave `mission:<id>`; o segundo resgate responde 409.
- Testes de integração incluem duas requisições idênticas concorrentes.

## 6. Banco local do app (cache)

`expo-sqlite/kv-store` guarda um JSON por store: `mind.profile`, `mind.economy`, `mind.library`, `mind.music`. Tokens ficam no SecureStore. Não é uma réplica relacional; é cache offline com a mesma semântica de domínio do `@mind/core`.

## 7. Migrações e seed

```powershell
cd services/api
docker compose up -d
Copy-Item .env.example .env
npx.cmd prisma migrate dev
npm.cmd run db:seed -w @mind/api
```

Conta demo (somente desenvolvimento): `demo@mind.app` / `MindDemo123!`.

## 8. RLS na alternativa Supabase

`supabase/migrations/001_init.sql` espelha o schema e habilita RLS em todas as tabelas expostas, com policies por `auth.uid()`. Catálogo público é somente leitura.

Importante: RLS só protege se todas as tabelas expostas tiverem policy correta; a `secret key` ignora RLS e nunca deve ir ao app. A migração foi escrita, mas **não executada** aqui por falta de projeto Supabase/CLI configurado.

## 9. Exportação e exclusão

- API: `GET /v1/me/export` devolve JSON do usuário; `DELETE /v1/me` apaga em cascata.
- App: Configurações → Exportar dados (arquivo JSON) e Apagar dados locais.
- Nada de dados pessoais é vendido; ver [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md).
