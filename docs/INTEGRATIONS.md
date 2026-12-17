# MIND → Integrações externas

Pesquisa feita em **16/12/2026** contra a documentação oficial de cada fornecedor.
Stack alvo: app Expo SDK 58 (React Native/TypeScript) + backend Node/Fastify/PostgreSQL.

Este documento responde, para cada integração: **o que é oficial**, **o que não é possível**,
**quais credenciais existem**, **quais são as limitações** e **qual é a alternativa legítima**.

> **Convenção de honestidade:** números e comportamentos abaixo vêm das páginas oficiais listadas em
> *Fontes*. Onde uma página oficial não abriu, está escrito **não verificado** em vez de suposto.

---

## 0. Regras gerais (valem para todas as integrações)

1. **Segredo nunca sai do servidor.** Todo provedor pago/autenticado é chamado pelo backend MIND
   (Fastify), nunca direto do app. O app fala com a API do MIND.
2. **`EXPO_PUBLIC_*` é público.** A Expo documenta que variáveis com esse prefixo são inlined no bundle
   e ficam visíveis em texto puro no app compilado: *"Do not store sensitive info, such as private keys,
   in `EXPO_PUBLIC_` variables."* ([docs.expo.dev](https://docs.expo.dev/guides/environment-variables/))
3. **Todo provedor externo fica atrás de um adapter** com interface estável. O app nunca importa SDK de
   fornecedor direto na tela.
4. **Estado explícito quando não configurado.** Ex.: `YouTube: não configurado (YOUTUBE_API_KEY ausente)`.
   Nunca fingir que a integração existe.
5. **Modo demo sempre funcional e offline**: catálogo local + assets empacotados, sem depender de rede,
   chave ou quota.

---

## 1. YouTube

### 1.1 YouTube Data API v3

**O que é oficial**

API REST em `https://youtube.googleapis.com/youtube/v3`. Endpoints úteis para o MIND:

| Endpoint | Custo de quota | Observações verificadas |
| --- | --- | --- |
| `search.list` | **1 unidade por chamada, mas com bucket próprio: 100 chamadas/dia por padrão** | `part` deve ser `snippet`. Aceita `q`, `type[]`, `maxResults`, `pageToken`, `regionCode`, `relevanceLanguage`, `videoDuration`, `videoEmbeddable`, `safeSearch`, `publishedAfter/Before`. |
| `videos.list` | **1** | Até **50 IDs** por requisição. `part` obrigatório (`snippet`, `contentDetails`, `statistics`, `status`, `player`…). `id`, `chart` ou `myRating` (exatamente um). |
| `channels.list` | **1** | `part` obrigatório. Dados públicos aceitam API key. |
| `playlistItems.list` | **1** | `maxResults` de 0 a 50 (padrão 5). Playlist pública ou não listada **não** exige OAuth; privada exige. |
| `captions.list` | **50** | (Tabela oficial de quota.) |
| `captions.download` | **200** | Ver 1.3. |

Limite diário padrão, segundo a página oficial de quota:

- **100** chamadas de `search.list` (bucket próprio, 1 unidade cada);
- **100** chamadas de `videos.insert`;
- **10.000** unidades/dia somadas para **todos os outros endpoints**.

> A quota reseta à **meia-noite no horário do Pacífico (PT)**. Toda requisição, **inclusive inválida**,
> custa no mínimo 1 ponto. Cada **página adicional** de resultados conta como uma nova requisição.

**O que não é possível**

- Aumentar quota sem processo: é preciso o *API Compliance Audit* / formulário de extensão de quota
  (link na seção *Usage and Quotas* das Developer Policies). Quota extra só vale para o caso aprovado.
- Usar a API para baixar vídeo/áudio, cachear conteúdo audiovisual ou permitir reprodução offline
  (proibido pelas Developer Policies, seção III.E.1).
- Acessar serviços não documentados ou fazer engenharia reversa dos serviços do YouTube (III.D.7).
- Considerar `search.list` barato: 100 chamadas/dia é pouco. Um app que busca a cada tecla consome o dia
  inteiro em minutos. **Cachear e debounce é obrigatório**, não otimização.

**Credenciais e env vars**

- **API key** → só para dados públicos (`YOUTUBE_API_KEY`, no backend).
- **OAuth 2.0** → para dados privados/escrita (ex.: `mine=true`, legendas). O fluxo no app móvel deve ser
  *Authorization Code + PKCE* ou o fluxo de app instalado; o `client_secret` e o `refresh_token` ficam no
  backend.
- Escopos documentados: `youtube`, `youtube.readonly`, `youtube.force-ssl`, `youtubepartner`,
  `youtube.upload`, `youtube.channel-memberships.creator`, `youtubepartner-channel-audit`.

**Limitações**

- Cota pequena e compartilhada; erros contam.
- `part` é obrigatório: sem `part` não há resposta.
- Paginação (`pageToken`) também consome.
- Um projeto por API Client (Developer Policies III.D.1.3) e projeto inativo por 90 dias pode perder cota.

**Alternativa legítima**

Cachear metadados no Postgres, usar o embed (que **não** consome quota da Data API) para reprodução e
reservar `search.list` para uma única busca explícita do usuário.

**Fontes**

- https://developers.google.com/youtube/v3/getting-started
- https://developers.google.com/youtube/v3/determine_quota_cost
- https://developers.google.com/youtube/v3/docs/search/list
- https://developers.google.com/youtube/v3/docs/videos/list
- https://developers.google.com/youtube/v3/docs/playlistItems/list
- https://developers.google.com/youtube/registering_an_application

---

### 1.2 Reprodução oficial: IFrame Player API / embed

**O que é oficial**

- URL de embed: `https://www.youtube.com/embed/VIDEO_ID`
- API JS: `https://www.youtube.com/iframe_api`, com a função global obrigatória `onYouTubeIframeAPIReady`.
- `YT.Player(elemento, { videoId, playerVars, events })`.
- Requisitos de tamanho: viewport **mínimo 200×200 px**; para 16:9 recomenda-se **480×270 px**.
- Parâmetros suportados (lista oficial completa): `autoplay`, `cc_lang_pref`, `cc_load_policy`, `color`,
  `controls`, `disablekb`, `enablejsapi`, `end`, `fs`, `hl`, `iv_load_policy`, `list`, `listType`, `loop`,
  `origin`, `playlist`, `playsinline`, `rel`, `start`, `widget_referrer`.
- `enablejsapi=1` habilita o controle por JS; `playsinline=1` é necessário para tocar embutido no iOS.

**No WebView (crítico para o MIND)**

A documentação oficial de *Required Minimum Functionality* exige que o player embutido receba o header
`HTTP Referer`. Em WebView o Referer é vazio por padrão, então o app **precisa** setá-lo:

- Android: `loadUrl(url, { Referer: "https://<applicationId>" })` ou `loadDataWithBaseURL`.
- iOS: `loadRequest:` com header `Referer` (ou o parâmetro `origin` quando não for possível).
- Formato: `https://` + o app ID registrado na loja (reverse-DNS, ex. `https://com.example.mind`).
- Usar WebView do sistema: `WKWebView` (iOS) e `WebView`/Custom Tabs (Android) → no Expo, `react-native-webview`.

Sem Referer o player retorna o **erro 153** ("request does not include the HTTP Referer header").
Os erros **101/150** significam que o dono do vídeo não permite incorporação.

**O que não é possível**

- Baixar vídeo/áudio, tocar offline, ou "extrair só o áudio" pelo player oficial (ToS do YouTube, item 1;
  Developer Policies III.E.1).
- Circundar, burlar ou desabilitar anúncios/branding: o ToS proíbe *"circumvent, disable, fraudulently
  engage with, or otherwise interfere with any part of the Service"* (item 2).
- Scraping/automação do site (ToS, item 3).
- Colocar overlays, frames ou qualquer elemento visual em cima do player (RMF – *Overlays and frames*).
- Esconder o logo do YouTube: `modestbranding` está **deprecado e sem efeito**.
- Desligar vídeos relacionados: desde 2018 `rel=0` só restringe aos vídeos do mesmo canal.
- Reprodução em segundo plano / modo "só áudio" via player embutido: não há parâmetro oficial para isso.

**Credenciais e env vars**

Nenhuma chave é necessária para o embed. Só a identificação via Referer/app ID.

**Limitações**

- O player é uma WebView/iframe: `expo-video` **não** toca uma URL de página do YouTube (ele toca mídia
  direta: MP4/HLS). Para YouTube, use `react-native-webview` com o embed.
- Autoplay: um player só pode tocar automaticamente se estiver visível (mais de metade na tela) e não
  pode haver dois tocando ao mesmo tempo.
- O vídeo precisa ser incorporável (erros 101/150).

**Alternativa legítima**

Embed em WebView com Referer correto; ou abrir o link no app do YouTube. Para áudio em segundo plano,
usar arquivos locais do usuário com `expo-audio` (ver seção 2).

**Fontes**

- https://developers.google.com/youtube/iframe_api_reference
- https://developers.google.com/youtube/player_parameters
- https://developers.google.com/youtube/terms/required-minimum-functionality
- https://www.youtube.com/t/terms
- https://developers.google.com/youtube/terms/developer-policies

---

### 1.3 Transcrições e legendas

**O que é oficial**

- `captions.download` (`GET /youtube/v3/captions/{id}`), custo **200** unidades.
- Escopos exigidos: `https://www.googleapis.com/auth/youtubepartner` **ou**
  `https://www.googleapis.com/auth/youtube.force-ssl`.
- A própria documentação diz: *"Calling this method requires permission to edit the video's captions."*
  Ou seja: **o OAuth precisa ser do dono do vídeo** (ou de um CMS/partner autorizado). Não existe como
  baixar a legenda de um vídeo público de terceiros pela API oficial.
- Formatos via `tfmt`: `sbv`, `scc`, `srt`, `ttml`, `vtt`; tradução via `tlang` (BCP-47).
- `captions.list` custa **50** unidades.

**O que não é possível**

- Obter a transcrição automática (ASR) de um vídeo alheio por API oficial.
- Extrair legendas do player embutido como se fossem uma API (`player.getOption('captions', …)` só ajusta
  fonte e recarrega os dados exibidos, não entrega o arquivo).

**Credenciais e env vars**

- `YOUTUBE_OAUTH_CLIENT_ID`, `YOUTUBE_OAUTH_CLIENT_SECRET`, `YOUTUBE_OAUTH_REFRESH_TOKEN` (backend),
  além de `YOUTUBE_API_KEY`.

**Limitações**

- 200 unidades por download (1/50 da cota diária total).
- Só para o próprio conteúdo do usuário autenticado.

**Alternativa legítima**

- **Legendas fornecidas pelo usuário**: o usuário importa `.srt`/`.vtt` (ou o MIND gera a transcrição a
  partir do áudio que o usuário possui, via IA) e o app parseia localmente e sincroniza com `expo-video`
  (`subtitleTrack`) ou com o próprio player.
- Para vídeos do usuário, o fluxo oficial é OAuth → `captions.list` → `captions.download`.

**Fontes**

- https://developers.google.com/youtube/v3/docs/captions/download
- https://developers.google.com/youtube/v3/determine_quota_cost

---

### 1.4 Quando não há API key

Estado que o app deve exibir (explícito, nunca silencioso):

```
YouTube: não configurado
  - busca e metadados: indisponíveis (YOUTUBE_API_KEY ausente)
  - reprodução: disponível via embed (não usa chave)
  - catálogo: modo demonstração
```

**Catálogo de demonstração** (funciona sem chave, sem rede e sem quota):

- Lista local (JSON) com `videoId`, título, canal, duração e descrição fixos.
- Thumbnails locais (`assets/youtube/…`) para o modo offline; quando houver rede, usar as URLs de
  thumbnail devolvidas pela própria API em `snippet.thumbnails`.
- Reprodução pelo embed oficial quando houver rede; caso contrário, card com link externo.
- Nada de busca falsa: o campo de busca fica **desabilitado** com a explicação acima.

---

## 2. Música

### 2.1 YouTube Music

**O que é oficial:** nada. Não existe YouTube Music API pública.

Evidência: a página oficial de desenvolvedores do YouTube (https://developers.google.com/youtube/) lista
exatamente cinco superfícies de integração — **Data API, Analytics & Reporting, Subscribe Buttons,
Live streaming e IFrame Player API** (além do player de embed). Não há "YouTube Music API". Os tipos de
recurso da YouTube Data API também não incluem catálogo musical do YouTube Music.

**O que não é possível**

- Tocar ou listar o catálogo do YouTube Music.
- Baixar áudio de vídeos do YouTube (ToS, item 1; Developer Policies III.E.1).
- Usar APIs não documentadas do YouTube Music (Developer Policies III.D.7).

**Credenciais:** nenhuma (não há o que autenticar).

**Alternativa legítima:** reproduzir o vídeo pelo player oficial de embed (seção 1.2) ou usar arquivos
de música locais do usuário (seção 2.4).

**Fontes**

- https://developers.google.com/youtube/
- https://developers.google.com/youtube/terms/developer-policies

---

### 2.2 Spotify Web API

**O que é oficial**

- Web API REST (`https://api.spotify.com/v1`) para catálogo, playlists, biblioteca e controle de playback.
- Três fluxos citados na documentação: Authorization Code, Authorization Code with PKCE e Client Credentials.
- **Web Playback SDK** é *"a client-side only JavaScript library designed to create a local Spotify Connect
  device in your browser"* → é JS de navegador, não SDK nativo React Native.
- Web Playback SDK **exige Spotify Premium** (assinaturas Premium "somente mobile" são excluídas).

**O que não é possível**

- Streamar áudio do Spotify dentro de um app Expo nativo: o SDK de reprodução é de navegador.
- Usar o Web Playback SDK comercialmente sem aprovação: *"This SDK must not be used in commercial projects
  without Spotify's prior written approval."*
- Baixar/guardar as músicas do Spotify.

**Credenciais e env vars**

- `SPOTIFY_CLIENT_ID` (pode ficar no app no fluxo PKCE).
- `SPOTIFY_CLIENT_SECRET` (**backend apenas**; nunca em `EXPO_PUBLIC_*`).
- `SPOTIFY_REDIRECT_URI` (cadastrado no dashboard do app).
- `SPOTIFY_REFRESH_TOKEN` (backend, se o backend renovar tokens).

**Limitações**

- Quotas agrupadas em buckets **não publicados** e sujeitos a mudança.
- `429` pode ser rate limit **ou** quota: diferenciar pelo campo `error.reason`
  (`QUOTA_EXCEEDED` = quota, ausente = rate limit) e respeitar o header `Retry-After`.
- Um cliente de música completo exige licença/consentimento do usuário e playback no dispositivo Spotify.

**Alternativa legítima**

Usar a Web API **só para metadados** (buscar faixa, capa, artistas) e abrir o app do Spotify para tocar
(deep link). Para tocar dentro do MIND em modo demo, usar arquivos locais (2.4).

**Fontes**

- https://developer.spotify.com/documentation/web-api
- https://developer.spotify.com/documentation/web-api/concepts/rate-limits
- https://developer.spotify.com/documentation/web-playback-sdk

---

### 2.3 Apple MusicKit

**Não verificado.** As páginas oficiais da Apple não carregaram nas tentativas desta pesquisa
(`developer.apple.com/documentation/musickit` e `.../applemusicapi` retornaram vazio/404).

O que se pode afirmar sem inventar: existe documentação oficial em
https://developer.apple.com/documentation/musickit. Detalhes de credenciais (developer token, user token),
limitações e requisitos **devem ser lidos na fonte** antes de qualquer implementação. Não implementar
nada de MusicKit no MIND com base neste documento.

---

### 2.4 Arquivos locais do usuário + arquitetura de adapter (recomendado para o modo demo)

**O que é oficial**

- `expo-audio` (SDK 58, `~58.0.12`) toca arquivos locais (`require()`), URIs remotos ou playlists
  (`useAudioPlaylist`), com controles de lock screen e reprodução em segundo plano.

**Arquitetura recomendada**

```ts
// packages/core/src/music/types.ts (contrato, não implementação)
export interface MusicProvider {
  readonly id: 'local' | 'youtube' | 'spotify' | 'demo';
  isConfigured(): boolean;
  search(query: string): Promise<TrackRef[]>;
  resolve(track: TrackRef): Promise<PlaybackSource>;
}

export type PlaybackSource =
  | { kind: 'audio-file'; uri: string }   // expo-audio
  | { kind: 'youtube-embed'; videoId: string } // react-native-webview
  | { kind: 'external-app'; deepLink: string } // Spotify/YouTube app
  | { kind: 'none'; reason: string };
```

- `LocalFilesProvider` → `expo-audio` (`kind: 'audio-file'`).
- `YouTubeEmbedProvider` → `react-native-webview` (`kind: 'youtube-embed'`), mesmas regras do Referer.
- `SpotifyMetadataProvider` → metadados + deep link (`kind: 'external-app'`).
- `DemoProvider` → assets empacotados (CC0/próprios), sempre disponível.

**Reprodução em segundo plano com `expo-audio`** (documentado):

1. Config plugin `["expo-audio", { "enableBackgroundPlayback": true }]` no `app.json` → gera
   `FOREGROUND_SERVICE_MEDIA_PLAYBACK` (Android) e `UIBackgroundModes: audio` (iOS).
2. `setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' })`.
3. No Android, chamar `player.setActiveForLockScreen(true, { title, artist, albumTitle })`, senão o áudio
   para após **~3 minutos** em segundo plano (limitação do SO).

**Limitações**

- O áudio para automaticamente se o fone/Bluetooth desconectar.
- Config plugin exige **development build** (não funciona no Expo Go, que não recompila código nativo).
- `playbackRate`: Android 0.1–2.0; iOS 0.0–2.0.

**Fontes**

- https://docs.expo.dev/versions/v58.0.0/sdk/audio/

---

## 3. IA

### 3.1 Provedores com API server-side

| Provedor | Base URL | Env var | Observações verificadas |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `OPENAI_API_KEY` | Auth `Authorization: Bearer <key>`. A doc avisa: não expor em código client-side (browser/app); carregar de env var no servidor. |
| Anthropic | `https://api.anthropic.com` | `ANTHROPIC_API_KEY` | Headers `Authorization: Bearer` (ou `x-api-key`) + `anthropic-version` + `content-type`. SDK e CLI leem `ANTHROPIC_API_KEY`. |
| Google Gemini | `https://generativelanguage.googleapis.com` | `GEMINI_API_KEY` ou `GOOGLE_API_KEY` | `GOOGLE_API_KEY` tem precedência quando ambas existem. O CLI `gemini-api` lê só `GEMINI_API_KEY`. |

**O que não é possível**

- Usar chave de IA no cliente: a doc da OpenAI diz para não expor em browsers/apps; a doc do Gemini diz
  *"Never expose keys client-side in production: Do not hardcode API keys directly in web or mobile apps."*
- Assumir que a chave do app é segura: qualquer string em `EXPO_PUBLIC_*` é extraível do bundle.

**Credenciais e env vars**

```dotenv
# services/api/.env  (NUNCA no app)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GEMINI_API_KEY=...
# GOOGLE_API_KEY=...   # se existir, tem precedência sobre GEMINI_API_KEY

# apps/mobile/.env  (somente público)
EXPO_PUBLIC_API_URL=http://localhost:3000
```

**Limitações**

- Gemini: desde 28/05/2026 as chaves novas do AI Studio nascem como *auth keys* (ligadas a service
  account); chaves *standard* sem restrição são rejeitadas. Chaves novas podem levar até 1 minuto para
  ativar (401 `UNAUTHENTICATED` no primeiro request é normal).

---

### 3.2 Padrão OpenAI-compatible

**O que é:** vários provedores expõem o formato de Chat Completions da OpenAI, então o mesmo SDK funciona
trocando apenas `baseURL` + `apiKey`.

**Exemplo oficial verificado (Gemini):**

```ts
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});
```

A doc do Gemini lista como suportados: chat, streaming, function calling, imagem, áudio, embeddings,
structured output, batch e `service_tier` (flex/priority). Também avisa que a compatibilidade está em
**beta** e que parâmetros desconhecidos podem ser **silenciosamente ignorados**.

**Limitações**

- Não é garantia de paridade: features específicas do provedor (`thinking_config`, `cached_content`) só
  via `extra_body` no Gemini.
- Cada provedor tem sua própria tabela de modelos.

**Fontes**

- https://developers.openai.com/api/docs/quickstart
- https://platform.claude.com/docs/en/api/overview
- https://ai.google.dev/gemini-api/docs/api-key
- https://ai.google.dev/gemini-api/docs/openai

---

### 3.3 Regra: chaves só no backend

```
[app Expo] --(Bearer token do usuário)--> [API Fastify] --(API key do provedor)--> [OpenAI/Gemini/Anthropic]
                                                 |
                                          [Postgres/Prisma]
```

- O app nunca conhece a chave do provedor.
- O backend aplica rate limit por usuário, orçamento e timeout.
- Se um provedor for chamado direto pelo app (ex.: Spotify com PKCE), é porque o token é **do usuário**,
  não do projeto.

---

### 3.4 Custos e limites

- **Não há preço neste documento de propósito.** Preços mudam; consultar a página oficial de preços de
  cada provedor (`platform.openai.com`, `platform.claude.com`, `ai.google.dev`) antes de aprovar orçamento.
- Limites são reais e são por tier: a Anthropic organiza limites em tiers com **RPM** (requests/min) e
  **TPM** (tokens/min) mais limite de gasto mensal; a OpenAI devolve headers `x-ratelimit-limit-requests`,
  `x-ratelimit-remaining-tokens`, `x-ratelimit-reset-requests` etc.
- O que o MIND precisa implementar: rate limit por usuário, teto de orçamento diário, timeout, retry com
  backoff em 429/5xx, e log de tokens por requisição.

---

## 4. Autenticação e banco

Estado atual (16/12/2026): o backend principal foi implementado em `services/api` com **Fastify 5 + Prisma 7 + PostgreSQL 17** (36 modelos, migração, seed e 69 testes). `supabase/migrations/001_init.sql` traz a alternativa gerenciada com RLS, escrita mas **não executada** neste ambiente. A escolha do projeto foi Postgres + Prisma; as duas opções continuam documentadas abaixo para comparação.

### 4.1 PostgreSQL + Prisma (escolha do projeto)

**O que é oficial**

- Prisma ORM suporta PostgreSQL e compatíveis (Prisma Postgres, Neon, Supabase, self-hosted).
- `DATABASE_URL` para a URL de runtime e `DIRECT_URL` para CLI/migrações:

  ```dotenv
  DATABASE_URL="postgres://user:pass@host-pooler:6543/db?pgbouncer=true"  # pooler, runtime
  DIRECT_URL="postgres://user:pass@host:5432/db"                          # direto, migrate
  ```

- Prisma v7 usa `prisma.config.ts` e driver adapters (`@prisma/adapter-pg`):
  `new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })`.

**Limitações**

- O pooler (Supavisor/PgBouncer em transaction mode, porta 6543) não serve para `LISTEN/NOTIFY` nem para
  estado de sessão → migrações vão pela conexão direta.
- No Prisma v7 os defaults do driver `pg` mudaram: connection timeout `0` (sem timeout) e idle timeout
  `10s` (era `300s` no v6) → configurar explicitamente para produção.
- Prisma não é um provedor de auth: sessão/token continua sendo implementado no backend (Fastify).

**Quando faz sentido**

Você já tem um backend próprio (Fastify), quer controle total do schema/migrações, quer lógica de
autorização no servidor, e o app fala só com a sua API. É o caso do MIND.

### 4.2 Supabase (Auth + RLS)

**O que é oficial**

- Chaves: **publishable** (`sb_publishable_…`, pode ir no app) e **secret** (`sb_secret_…`, só no backend).
  As antigas `anon`/`service_role` (JWT) estão em depreciação — a doc diz "early 2027".
  ```dotenv
  # app (público)
  EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
  # backend (secreto)
  SUPABASE_URL=https://your-project.supabase.co
  SUPABASE_SECRET_KEY=sb_secret_...
  ```
- RLS (Row Level Security) é um primitivo do Postgres: cada policy é um `WHERE` aplicado a toda query.

**Limitações (todas citadas da doc oficial)**

- *"A table in an exposed schema without RLS is readable and writable by any role with a grant on it."*
  RLS não é opcional.
- **Grant ≠ policy**: primeiro o Postgres checa privilégios da tabela, depois a policy. Um erro `42501`
  é falta de grant, não policy.
- A **secret key ignora RLS** (`service_role` tem `BYPASSRLS`): nunca no app, nunca em `EXPO_PUBLIC_*`.
- Policies com um ramo `auth.uid() is null or …` vazam a tabela inteira para requisições sem usuário.
- Policies recursivas entre duas tabelas causam `42P17`.
- Toda tabela precisa de testes pgTAP (`supabase test db`).

**Quando faz sentido**

Você quer Auth, storage e realtime prontos, e aceita que o app acesse o banco direto via Data API,
governado por RLS. Faz sentido para um MVP rápido; exige disciplina de RLS e testes.

### 4.3 Comparação rápida

| Critério | Postgres + Prisma | Supabase |
| --- | --- | --- |
| Autorização | no backend (código) | no banco (RLS) |
| App acessa o banco? | não, só a API | sim, via Data API |
| Auth pronta | não (implementar) | sim |
| Risco principal | SQL/injeção, sessão mal feita | tabela sem RLS / policy errada |
| Migrações | Prisma Migrate | SQL migrations (`supabase/migrations`) |
| Ideal para | produto com backend próprio | MVP rápido com poucos serviços |

**Não misturar sem motivo:** usar Supabase só como Postgres gerenciado + Prisma é válido, mas aí RLS não
protege nada sozinho (as requisições chegam pelo backend com credencial própria) e a Data API deve ficar
fechada.

**Fontes**

- https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/getting-started/api-keys
- https://www.postgresql.org/docs/current/ddl-rowsecurity.html

---

## 5. Expo / mobile (SDK 58)

Links versionados na **v58.0.0**: `https://docs.expo.dev/versions/v58.0.0/sdk/<módulo>/`.

| Módulo | Versão recomendada | Link | Limitação relevante |
| --- | --- | --- | --- |
| `expo-audio` | `~58.0.12` | [audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) | Background exige config plugin + `setAudioModeAsync` + `setActiveForLockScreen` no Android (senão para em ~3 min). O áudio para quando o fone/Bluetooth desconecta. Precisa de dev build. |
| `expo-video` | `~58.0.14` | [video](https://docs.expo.dev/versions/v58.0.0/sdk/video/) | Toca mídia (MP4/HLS), não página do YouTube. Cache de 1 GB por padrão, sem DRM, e sem cache de HLS no iOS. Dois `VideoView` sobrepostos com `contentFit: cover` podem renderizar fora dos limites (workaround: `surfaceType: textureView`). No Android, vários `VideoView` com o mesmo player não funcionam. |
| `react-native-webview` | `14.0.1` | [webview](https://docs.expo.dev/versions/v58.0.0/sdk/webview/) | Só Android/iOS (não web). Para YouTube é obrigatório setar o header `Referer` (ou `origin`) — sem isso, erro 153. Sempre usar WebView do sistema. |
| `expo-sqlite` | `~58.0.19` | [sqlite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) | `execAsync()` **não** escapa parâmetros (usar prepared statements). SQLCipher **não** funciona no Expo Go (exige prebuild e rebuild). Na web exige WASM + headers COEP/COOP. `withExclusiveTransactionAsync()` abre outra conexão, então PRAGMAs não valem dentro dela. |
| `expo-secure-store` | `~58.0.4` | [securestore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) | Só Android/iOS/tvOS (**sem web**). Payloads grandes podem ser rejeitados pela plataforma (o iOS historicamente recusou acima de ~2048 bytes). `requireAuthentication` não funciona no Expo Go quando há biometria. No iOS os dados sobrevivem à desinstalação. |
| `expo-notifications` | `~58.1.12` | [notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) | Push remoto **não** funciona no Expo Go no Android desde o SDK 53 (precisa dev build); notificações locais continuam no Expo Go. Alarmes exatos exigem `SCHEDULE_EXACT_ALARM` (negado por padrão no Android 14+). O `projectId` do EAS é obrigatório para `getExpoPushTokenAsync`. |

Notas adicionais:

- **`expo-audio`**: prefira os hooks `useAudioPlayer`, `useAudioPlaylist`, `useAudioPlayerStatus`.
- **`expo-video`** tem `supportsBackgroundPlayback` e `supportsPictureInPicture` via config plugin.
- **`expo-notifications`** usa `expo-task-manager` para notificações headless em background.
- **`react-native-webview`** está incluído no Expo Go; os demais módulos com config plugin exigem dev build.

---

## 6. Variáveis de ambiente

Legenda de local: **app** = `apps/mobile` (pode ir no bundle), **backend** = `services/api` (secreto),
**backend/CLI** = usado por comandos de migração.

| Variável | Serviço | Onde fica | Obrigatória? |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | API MIND | app | Sim |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase | app | Só se o app usar Supabase direto |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase | app | Só se o app usar Supabase direto (é pública) |
| `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` | Spotify | app | Não (fluxo PKCE) |
| `YOUTUBE_API_KEY` | YouTube Data API v3 | backend | Não (sem ela: modo demo) |
| `YOUTUBE_OAUTH_CLIENT_ID` | YouTube OAuth | backend | Só para dados do usuário/legendas |
| `YOUTUBE_OAUTH_CLIENT_SECRET` | YouTube OAuth | backend | Só para dados do usuário/legendas |
| `YOUTUBE_OAUTH_REFRESH_TOKEN` | YouTube OAuth | backend | Só para dados do usuário/legendas |
| `DATABASE_URL` | PostgreSQL | backend | Sim (quando o backend existir) |
| `DIRECT_URL` | PostgreSQL | backend/CLI | Recomendada (pooler × migrate) |
| `OPENAI_API_KEY` | OpenAI | backend | Não |
| `ANTHROPIC_API_KEY` | Anthropic | backend | Não |
| `GEMINI_API_KEY` | Google Gemini | backend | Não |
| `GOOGLE_API_KEY` | Google Gemini | backend | Não (se existir, tem precedência sobre `GEMINI_API_KEY`) |
| `SUPABASE_URL` | Supabase | backend | Só se o backend usar Supabase |
| `SUPABASE_SECRET_KEY` | Supabase | backend | Só se o backend usar Supabase (ignora RLS) |
| `SPOTIFY_CLIENT_SECRET` | Spotify | backend | Não |
| `SPOTIFY_REDIRECT_URI` | Spotify | backend | Não |

> O `projectId` do EAS não é uma env var fixa: `getExpoPushTokenAsync` o lê de
> `Constants.expoConfig.extra.eas.projectId` ou `Constants.easConfig.projectId` (app config). Sem ele, a
> chamada rejeita com `ERR_NOTIFICATIONS_NO_EXPERIENCE_ID`.

> Regra dura: nenhuma chave de IA, banco, YouTube ou Spotify em variável `EXPO_PUBLIC_*`.
> Só `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` e chaves públicas (Supabase publishable, Spotify
> client ID) podem ir no app.

---

## 7. O que não foi verificado nesta pesquisa

- **Apple MusicKit**: `developer.apple.com/documentation/musickit` e `.../applemusicapi` não carregaram
  (404/vazio). Nenhum detalhe de credencial ou limitação foi afirmado neste documento.
- Páginas de **preços** de IA: não foram consultadas de propósito; preços devem ser verificados na fonte
  antes de qualquer orçamento.
- Detalhes de `captions.list` além do custo de quota (a página consultada foi a de `captions.download`).
