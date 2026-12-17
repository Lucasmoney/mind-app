# MIND — Integration setup

Passo a passo para ligar as integrações externas. **Nenhuma chave real está neste repositório.** Sem uma chave, o MIND mostra um estado explícito e continua funcionando no modo local/demo.

> Regra dura: chaves de IA, Google, YouTube e banco ficam somente no servidor (`services/api/.env`). O app mobile só recebe `EXPO_PUBLIC_API_URL`.

## 0. Pré-requisitos

- Node 22+ e npm.
- Docker Desktop (Postgres) ou um PostgreSQL 17 acessível.
- Um projeto no [Google Cloud Console](https://console.cloud.google.com/).
- Opcional: uma chave de provedor de IA (OpenAI, Anthropic ou Gemini).

## 1. Criar o projeto no Google Cloud

1. Abra <https://console.cloud.google.com/projectcreate>.
2. Nome sugerido: `MIND`.
3. Anote o **Project ID**.
4. Em **APIs & Services → Library**, procure e habilite:
   - **YouTube Data API v3**.
   - (O OAuth usa as telas de consentimento, não uma API separada.)

## 2. Criar e restringir a API Key (busca pública)

1. **APIs & Services → Credentials → Create credentials → API key**.
2. **Restrict key**:
   - *API restrictions*: selecione apenas **YouTube Data API v3**.
   - *Application restrictions*: como a chave será usada pelo backend, prefira **IP addresses** com o IP fixo do servidor. Para desenvolvimento local dinâmico, deixe temporariamente sem restrição de aplicação e restringja a API.
3. Copie para `services/api/.env`:
   ```dotenv
   YOUTUBE_API_KEY=sua-chave
   ```
4. Nunca coloque essa chave em `apps/mobile/.env`.

**Quota:** a cota padrão da YouTube Data API v3 é limitada e `search.list` tem um bucket próprio (por padrão, 100 chamadas/dia; os demais endpoints somam 10.000 unidades/dia). O backend já faz cache em memória e o app faz debounce; não faça uma chamada por tecla.

### Modo sem chave (padrão do app 0.2.0)

Sem `YOUTUBE_API_KEY`, o app ainda mostra vídeos reais do YouTube: ele lê os feeds RSS públicos oficiais (`https://www.youtube.com/feeds/videos.xml?channel_id=...`) de 25 canais acompanhados e usa o oEmbed oficial para resolver um vídeo salvo. A reprodução é sempre o embed oficial. Não há scraping de páginas, download nem API não oficial. Limites: a busca por texto filtra os vídeos recentes desses canais (15 por canal), não o YouTube inteiro; a duração não vem no feed e fica oculta. Com a chave, a busca completa da YouTube Data API v3 tem prioridade.

## 3. OAuth 2.0 (conta Google / canais inscritos)

1. **Google Cloud → APIs & Services → OAuth consent screen**.
   - Tipo: *External* (para contas que não são da mesma organização).
   - Nome do app: `MIND`.
   - E-mail de suporte e contato.
   - Escopos (adicionar manualmente):
     - `openid`
     - `email`
     - `profile`
     - `https://www.googleapis.com/auth/youtube.readonly`
   - Enquanto o app não for verificado, adicione sua conta em **Test users**.
2. **Credentials → Create credentials → OAuth client ID**.
   - Tipo: **Web application** (o backend troca o código pelo token; o segredo fica no servidor).
   - **Authorized redirect URIs**: exatamente o valor de `GOOGLE_OAUTH_REDIRECT_URI`:
     - Desenvolvimento: `http://localhost:3000/v1/google/callback`.
     - Teste em celular na mesma rede: `http://SEU-IP:3000/v1/google/callback` (registre também).
     - Produção: `https://api.seudominio.com/v1/google/callback`.
3. Copie ID e secret para `services/api/.env`:
   ```dotenv
   GOOGLE_OAUTH_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_OAUTH_CLIENT_SECRET=...
   GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/v1/google/callback
   APP_OAUTH_REDIRECT=mind://oauth/google
   GOOGLE_TOKEN_ENCRYPTION_KEY=gere-64-caracteres-hex
   ```
   Gere a chave de criptografia:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

**Como o fluxo funciona:** o app pede `GET /v1/google/connect` (autenticado) → abre a URL do Google no navegador do sistema via `expo-web-browser` → o Google redireciona para o callback do backend → o backend troca o código (PKCE + secret), criptografa e guarda os tokens → redireciona para `mind://oauth/google?status=ok` → o app volta e atualiza o status. O app nunca vê o client secret nem os tokens do Google.

## 4. Provedor de IA (Mind AI generativo)

Escolha **um** provedor e coloque a chave apenas no backend:

```dotenv
# services/api/.env
AI_PROVIDER=openai            # openai | anthropic | gemini | openai_compatible
OPENAI_API_KEY=
OPENAI_MODEL=
# ou
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=
# ou
GEMINI_API_KEY=
GEMINI_MODEL=
# Para um gateway compatível com OpenAI:
OPENAI_BASE_URL=
```

Sem chave, `/v1/ai/*` responde `503 provider_not_configured` com dica. O app continua com o **modo local extrativo**, sempre rotulado, quando há transcrição.

## 5. Banco de dados

```powershell
cd services/api
docker compose up -d
Copy-Item .env.example .env
# edite DATABASE_URL e JWT_ACCESS_SECRET
cd ../..
npm.cmd install
npm.cmd run db:deploy -w @mind/api
npm.cmd run db:seed -w @mind/api
```

Conta demo de desenvolvimento: `demo@mind.app` / `MindDemo123!`.

## 6. App mobile

```powershell
Copy-Item apps/mobile/.env.example apps/mobile/.env
# edite:
EXPO_PUBLIC_API_URL=http://SEU-IP-LOCAL:3000
```

Em celular físico use o IP da máquina (não `localhost`). Rode `npm run api` e `npm run mobile`.

## 7. Testar cada integração

| Teste | Como | Esperado |
|---|---|---|
| API viva | `Invoke-RestMethod http://localhost:3000/health` | `status ok` e banco respondendo |
| YouTube sem chave | abrir Home, Explorar ou buscar um tema | Vídeos reais do YouTube dos canais acompanhados (feeds públicos), com o player oficial; catálogo demo só aparece como último recurso, rotulado |
| YouTube com chave | buscar "Nietzsche" | Vídeos reais, títulos, canais e miniaturas oficiais |
| Categoria | escolher Ciência | Busca real por termo de ciência |
| Paginação | "Carregar mais" | Próxima página oficial, sem centenas de vídeos de uma vez |
| Player | abrir um resultado | Embed oficial do YouTube com o ID correto |
| Embed bloqueado | abrir vídeo não incorporável | Mensagem + "Abrir no YouTube" |
| Google sem credenciais | Settings → Conta Google | Aviso de configuração, sem botão falso de conectado |
| Google com credenciais | conectar conta de teste | Canais inscritos aparecem em "Meus canais" |
| Biblioteca | salvar vídeo e reiniciar o app | Registro permanece em SQLite |
| Anotação | criar, fechar e abrir | Continua na biblioteca |
| IA com transcrição | importar SRT/VTT e pedir resumo | Resumo cita trechos |
| IA sem transcrição | vídeo real, "analisar título e descrição" | Aviso de análise limitada, sem timestamps inventados |
| Economia | concluir missão independente | XP/moedas creditados uma vez |
| Política YouTube | assistir/curtir/compartilhar | Nenhuma recompensa |
| Música externa | salvar link e abrir | Abre o YouTube Music/YouTube; nada é baixado |

## 8. Variáveis de ambiente

| Variável | Onde | Obrigatória | Para quê |
|---|---|---|---|
| `EXPO_PUBLIC_API_URL` | app | Sim para modo online | URL do backend |
| `DATABASE_URL` | backend | Sim | Postgres |
| `JWT_ACCESS_SECRET` | backend | Sim | Sessão do usuário MIND |
| `YOUTUBE_API_KEY` | backend | Não | Busca/metadados reais |
| `GOOGLE_OAUTH_CLIENT_ID` | backend | Não | Conectar conta Google |
| `GOOGLE_OAUTH_CLIENT_SECRET` | backend | Não | Troca do código OAuth |
| `GOOGLE_OAUTH_REDIRECT_URI` | backend | Não | Callback registrado no Google |
| `GOOGLE_TOKEN_ENCRYPTION_KEY` | backend | Não | Criptografar tokens Google |
| `APP_OAUTH_REDIRECT` | backend | Não | Volta para o app (`mind://oauth/google`) |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | backend | Não | Mind AI generativo |
| `AI_PROVIDER` | backend | Não | Forçar um provedor |
| `OPENAI_MODEL` / `ANTHROPIC_MODEL` / `GEMINI_MODEL` | backend | Não | Escolher modelo |
| `SPOTIFY_CLIENT_ID` | app (público) | Não | Metadados musicais, se implementado |
| `SPOTIFY_CLIENT_SECRET` | backend | Não | Nunca no app |

## 9. Limitações oficiais (não são bugs)

- **Legendas de vídeos de terceiros**: a API oficial exige OAuth com permissão de edição sobre o vídeo. O MIND aceita SRT/VTT enviado pelo usuário e não faz scraping.
- **Download de vídeo/áudio do YouTube**: proibido pelos Termos e pelas Developer Policies. O MIND não baixa nada.
- **YouTube Music**: não há API pública de reprodução. O MIND abre links oficiais e guarda referências; não toca o catálogo do YouTube Music.
- **Anúncios e branding do player**: o embed oficial é usado como está, sem overlays ou remoção.
- **Quota**: se esgotar, a busca para; o restante do app continua.
- **Busca sem chave**: o app consulta os feeds públicos dos 25 canais acompanhados (últimos 15 vídeos de cada um). Isso não é a busca global do YouTube; para buscar qualquer termo no YouTube inteiro, configure `YOUTUBE_API_KEY` no servidor.

## 10. Problemas comuns

| Sintoma | Causa provável | Correção |
|---|---|---|
| `redirect_uri_mismatch` | URI diferente da registrada | Registre exatamente a mesma URI (http/https, porta, barra final) |
| `invalid_client` | ID/secret errados ou projeto errado | Recopiar credenciais |
| `Access blocked` | App em teste e conta fora dos test users | Adicionar conta em Test users |
| `403 quotaExceeded` | Cota diária | Esperar a renovação (meia-noite PT) ou pedir aumento |
| Player erro 153 | Falta header `Referer` na WebView | O app já envia `https://app.mind.quiet/`; verifique a versão |
| Player 101/150 | Dono não permite incorporação | Botão "Abrir no YouTube" |
| IA 503 | Nenhuma chave no servidor | Configurar provedor em `services/api/.env` |
| IA 422 `transcript_unavailable` | Sem transcrição | Importar SRT/VTT ou usar análise de metadados |
| App não conecta na API | `localhost` no celular | Usar IP da máquina na rede local |
| Moeda não muda ao assistir | Correto por política | Recompensas só por atividades próprias do MIND |
