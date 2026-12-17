# MIND — Arquitetura

## 1. Objetivos e restrições

- App mobile real para Android e iOS, não uma página web disfarçada.
- Funcionar offline para leitura, biblioteca, progresso e IA extrativa.
- Economia e recompensas autoritativas no servidor quando online.
- Nenhuma integração não oficial: YouTube só com Data API + embed; música só com fonte local/licenciada.
- Chaves de API nunca no aplicativo.
- Regras de negócio compartilhadas e testadas uma única vez.

## 2. Stack

| Camada | Escolha | Por quê | Alternativas |
|---|---|---|---|
| Mobile | Expo SDK 58, React Native 0.88, TypeScript, Expo Router | Roteamento nativo por arquivos, módulos oficiais para vídeo/áudio/SQLite, CNG para builds | Flutter (bom, mas sem compartilhar domínio TS), React Native CLI (mais nativo manual) |
| Estado | Zustand + persist | Pequeno, seletor simples, storage plugável | Redux (mais cerimônia), Context (muitos stores) |
| Cache local | `expo-sqlite/kv-store` | Persistência real em SQLite, síncrona, sem servidor | AsyncStorage (menos durável), MMKV (nativo extra) |
| Domínio | `@mind/core` TS puro | Uma regra, um teste, dois consumidores | Duplicar regras no app e na API |
| API | Fastify 5 + TypeScript + Zod | Rápido, tipado, validação explícita | Express (mais lento), Nest (mais estrutura) |
| Banco | PostgreSQL 17 + Prisma | Relacional para economia, ledger, usuários e biblioteca | Supabase gerenciado (alternativa documentada com RLS) |
| IA | Adapter server-side (OpenAI-compatible / Anthropic / Gemini) | Trocar provedor sem tocar no app; chave no servidor | SDK de um único provedor |
| Vídeo | `expo-video` (demo local) + WebView com embed oficial do YouTube | Player real e integração permitida | Extração de stream (proibida) |
| Áudio | `expo-audio` | Background playback oficial, playlist local | Player musical próprio (não há API pública do YouTube Music) |

## 3. Estrutura

```
MIND/
├── apps/mobile/
│   ├── src/app/              Rotas (Expo Router): tabs e stacks
│   ├── src/components/       UI, conteúdo, navegação, música
│   ├── src/features/         IA, biblioteca, recomendações, progresso
│   ├── src/state/            Stores persistidos e sessão
│   ├── src/data/             Catálogo demo e storage local
│   ├── src/services/         API client, lembretes
│   ├── src/design/           Tokens da Quiet Interface
│   ├── src/lib/              Formatação e utilidades
│   └── scripts/              Geração de assets (PNG, MP4, MP3)
├── packages/core/
│   ├── src/                  Tipos, economia, missões, conhecimento, recomendações,
│   │                         mapa mental, quiz, contratos e validação de IA, legendas, IA local
│   └── tests/                Testes Vitest do domínio
├── services/api/             Fastify + Prisma + Postgres + testes
├── supabase/migrations/      Alternativa gerenciada com RLS
└── docs/
```

## 4. Camadas do mobile

```
src/app (rotas)
   ↓ usa
src/features (fluxos)  +  src/components (UI)
   ↓ chama
src/state (Zustand, ações)  →  @mind/core (regras puras)
   ↓ persiste
expo-sqlite/kv-store          +  expo-secure-store (tokens)
   ↓ quando online
src/services/apiClient  →  API Fastify  →  Postgres
```

Regras:

- **Telas não alteram saldo.** Elas chamam ações do store; o store chama o motor de economia.
- **Nenhuma chave no app.** O `apiClient` fala só com o nosso backend.
- **Nenhum dado importante só na tela.** Tudo que importa passa pelo store persistido.
- **A IA não decide sozinha.** A saída do modelo é validada pelos parsers de `@mind/core` antes de ser usada.

## 5. Fluxos

### 5.1 Offline (padrão neste build)

```
toque → ação do store → creditReward(estado, evento, config)
                         ├─ ok: novo estado → SQLite + ledger
                         └─ erro: motivo explícito → toast, sem alterar saldo
```

O mesmo `creditReward` roda no servidor quando online. A UI nunca envia XP/moedas.

### 5.2 Online (API)

```
app → POST /v1/economy/claim { action, contentId }
       → autentica (JWT)
       → carrega estado do usuário
       → creditReward + transação Prisma (ledger com idempotencyKey única)
       → resposta { xp, coins, granted }
app → atualiza cache local
```

### 5.3 IA

```
app → POST /v1/ai/summary { videoId, transcript }
       → rate limit + orçamento
       → provedor (chave no servidor)
       → parse do JSON → parseSummaryContent
       → registra AiUsage
       → resposta
app → exibe; salva se o usuário quiser
```

Sem transcrição: a API e o app recusam. Sem provedor: `503 provider_not_configured` + dica; o app usa o modo local extrativo, sempre rotulado.

### 5.4 YouTube

```
app → backend → YouTube Data API v3 (YOUTUBE_API_KEY)
                  → vídeos, canais, miniaturas, metadados
app → WebView → https://www.youtube.com/embed/<id> (player oficial)
```

Nada de download, scraping, remoção de anúncios ou contorno de restrições.

## 6. Stores do app

| Store | Persiste | Responsabilidade |
|---|---|---|
| `profile` | Sim | Nome, onboarding, preferências, personagem equipado |
| `economy` | Sim | XP, moedas, ledger, inventário, missões, evidências |
| `library` | Sim | Salvos, histórico, notas, resumos, mapas, conceitos, conexões, quizzes, conversas, transcrições |
| `music` | Sim | Favoritos, playlists, fila, índice atual, repeat/shuffle |
| `session` | Não (token no SecureStore) | Conta online, login, logout, restauração |
| `player` | Não | Estado transitório de reprodução |
| `ui` | Não | Toast |

## 7. Persistência

- **Mobile:** um documento JSON por store em `expo-sqlite/kv-store`. É cache offline, não a fonte de verdade quando há servidor. Tokens no SecureStore.
- **Servidor:** Postgres relacional com usuários, ledger de XP/moedas, biblioteca, missões, inventário, loja, níveis, conversas e uso de IA. Todas as consultas são escopadas por usuário.
- **Migrações:** Prisma no backend; SQL com RLS na alternativa Supabase.

## 8. Testes

| Nível | Ferramenta | O que cobre |
|---|---|---|
| Domínio | Vitest | Economia, idempotência, limites, missões, recomendações, quiz, mapa, conhecimento, legendas, contratos e IA local |
| API | Vitest | Serviços, autorização por usuário, economia, IA sem chave |
| Mobile | `tsc --noEmit` + `expo export` | Tipos, resolução de módulos, bundle Android |
| Dispositivo | Manual / futuro E2E | Não executado neste ambiente (sem emulador Android configurado) |

## 9. Decisões e trade-offs

1. **Monorepo npm workspaces**: compartilhar `@mind/core` sem publicar pacote. Metro do Expo 58 resolve o workspace.
2. **Document store no mobile**: menos código e migrações simples no cache; o servidor mantém a integridade relacional.
3. **Economia pura e compartilhada**: a mesma função no app (offline) e na API (online), com testes. O servidor continua sendo a autoridade quando há conta.
4. **IA extrativa local**: honestidade antes de mágica. O app não finge um LLM.
5. **Embed oficial do YouTube**: respeita termos e anúncios; limita o controle do player, o que é aceitável.
6. **Música local**: o YouTube Music não tem API pública; o demo usa faixas próprias.
7. **Sem autoplay**: decisão de produto, não limitação técnica.

## 10. Não objetivos

- Rede social, comentários, feed infinito.
- Download de vídeos de terceiros.
- Substituir serviços musicais comerciais.
- Diagnóstico médico, jurídico ou financeiro.
- Rastreamento publicitário.

## 11. Fase 2: conteúdo real, YouTube e políticas

```
Busca/explorar/casa
   → useVideoSearch (debounce, paginação, cache)
   → API /v1/videos (pública, rate limit) ou /v1/videos/recommended (autenticada)
   → gateway YouTube Data API v3 (YOUTUBE_API_KEY no servidor)
   → metadados oficiais → upsert no Postgres → app

Player
   → /player/[id] → useVideo(id) (cache local ou /v1/videos/:id)
   → youtubeId presente → WebView com embed oficial + Referer
   → sem youtubeId e demo → expo-video (clipe próprio)
   → sem fonte → estado explícito
```

Decisões:

- **O app não chama o YouTube diretamente.** A chave fica no backend, onde ficam quota, cache e políticas.
- **Cache do app:** metadados oficiais em `mind.content`, com poda de 30 dias; IDs referenciados pela biblioteca são preservados para não quebrar dados salvos. Em produção, um job deve atualizar/expirar metadados conforme os termos do YouTube.
- **Fallback demo:** só aparece rotulado, com o aviso de configuração. Nunca é apresentado como resultado do YouTube.
- **Economia:** assistir, curtir, compartilhar, inscrever-se, comentar ou interagir com o player **não gera XP nem moedas**. O player não chama recompensa. Missões foram reescritas para atividades próprias (notas, mapas, quizzes, aplicação, projetos).
- **IA:** com transcrição, grounding completo; sem transcrição, o resumo pode usar apenas título/descrição em um modo declarado como limitado (`grounding: metadata_only`), sem timestamps.
- **Música:** YouTube Music não tem API pública de reprodução; o app abre links oficiais e guarda referências, além do player local de faixas próprias.
- **Conta Google:** OAuth authorization code + PKCE no backend, tokens criptografados no servidor, escopo `youtube.readonly`; o app só abre a URL e recebe o deep link de volta.

