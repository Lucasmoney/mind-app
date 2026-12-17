# MIND — Status da entrega

Atualizado em 17/12/2026 (Fase 2 · app 0.2.0). Legenda: **✅** completo e verificado · **🟡** parcial · **⛔** bloqueado por credencial externa · **➖** fora de escopo.

## 1. Resumo

- App mobile Expo SDK 58 com 5 abas e 19 fluxos de stack.
- Domínio compartilhado (`@mind/core`) com **61 testes**.
- Stores, sessão, feeds públicos do YouTube e parser do app com **20 testes**.
- API Fastify/Prisma/Postgres + OAuth Google: suíte própria com **124 testes**.
- **205 testes passando** em uma execução com Postgres real. Sem banco, **169 passam e 36 são pulados** (nunca simulados).
- Bundle Android compila com Metro.
- **Vídeos reais do YouTube no app sem chave**: 25 canais reais (PT/EN) via feeds RSS oficiais + oEmbed, reproduzidos no embed oficial. A busca completa no YouTube continua usando a YouTube Data API v3 quando `YOUTUBE_API_KEY` existe no servidor.
- **APK 0.2.0 arm64-v8a** de release gerado localmente (40 MB, assinado com debug keystore).
- Typecheck limpo no app, no core e na API.
- Nenhuma verificação em dispositivo físico/emulador neste ambiente.

## 2. Aplicativo mobile

| Módulo | Status | Evidência / lacuna |
|---|---|---|
| Navegação em 5 abas | ✅ | Expo Router; bundle Metro OK |
| Home | ✅ | Continuar assistindo, descobertas limitadas; vídeos reais do YouTube via API oficial ou feeds públicos dos canais acompanhados |
| Explorar | ✅ | Categorias disparam busca real (API ou feeds públicos); curadoria local sobre resultados oficiais; filtros persistidos |
| Busca | ✅ | Debounce, paginação oficial quando há API, canais reais, filtros, quota com mensagem; sem chave, busca nos feeds dos canais acompanhados |
| Catálogo público do YouTube (sem chave) | ✅ ao vivo no código | 25 canais reais verificados via RSS oficial + oEmbed; reprodução no embed oficial; sem scraping; busca limitada a esses canais e duração oculta quando o feed não informa |
| Player próprio | ✅ | Clipe demo local, seek, ±10 s, velocidade, tela cheia, legendas quando disponíveis |
| Player YouTube oficial | ✅ código / ⛔ ao vivo | WebView com embed oficial, Referer e `origin`, fallback "Abrir no YouTube"; sem rede/chave real neste ambiente. O embed é autocontido: eventos de reprodução não são propagados ao app para retomada de progresso |
| Miniaturas e canais reais | ✅ | URL oficial com fallback para arte procedural e monograma |
| Mind AI (7 fluxos) | ✅ modo local / ⛔ provedor | Resumo, mapa, chat, explicar, quiz, aplicar, comparar; análise de metadados rotulada |
| Biblioteca | ✅ | Salvos, histórico, resumos, mapas, anotações, conceitos, coleções |
| Segundo cérebro | ✅ | Conceitos, conexões aceitas/sugeridas/rejeitadas |
| Conta Google / Meus canais | ✅ código / ⛔ ao vivo | Conectar, status, inscrições, playlists, desconectar; falta credencial real |
| Música | ✅ local + externo | 4 faixas próprias, playlists pessoais, fila, player em background, referências e links YouTube Music |
| Progresso / árvore | ✅ | Nível, XP, moedas, estatísticas, 11 áreas, equipamentos, mascotes |
| Missões | ✅ | Diárias, semanais, desafios e criadas por vídeo; sem streak punitiva |
| Loja | ✅ | Equipamentos, mascotes e recompensas pessoais |
| Perfil / conquistas | ✅ | Personagem, inventário, conquistas, equipar itens |
| Personalização do personagem | 🟡 | Equipamentos mudam a silhueta; cabelo/roupas ainda não |
| Ovos / chocar | 🟡 | Modelo suporta; fluxo não implementado |
| Onboarding | ✅ | 3 passos, pular, conta online opcional |
| Auth online | ✅ | Registro/login/logout/restauração/refresh automático; sync da biblioteca ainda não |
| Configurações e privacidade | ✅ | Preferências, IA, exportar JSON, apagar dados, lembretes locais |

## 3. Conteúdo e integrações

| Recurso | Status | Observação |
|---|---|---|
| YouTube Data API v3 | ✅ código / ⛔ ao vivo | `search.list`, `videos.list`, `channels.list`, paginação, cache, quota; falta `YOUTUBE_API_KEY` |
| Feeds públicos do YouTube (sem chave) | ✅ | RSS oficial de canais (`feeds/videos.xml`) + oEmbed; 25 canais verificados; nenhum scraping de página, download ou API não oficial |
| Player embed oficial | ✅ código | Sem download, scraping, remoção de anúncios ou overlays |
| Canais oficiais | ✅ código | `/v1/channels` busca e faz cache de metadados |
| Canais inscritos | ✅ código / ⛔ ao vivo | OAuth `youtube.readonly`; falta credencial Google |
| Playlists do YouTube | ✅ código / ⛔ ao vivo | Mesmo OAuth |
| Legendas de terceiros | ➖ | API oficial exige OAuth do dono; SRT/VTT do usuário é suportado |
| IA generativa | ⛔ | Código e adapters prontos; falta chave de provedor |
| IA extrativa local | ✅ | Offline, sempre rotulada |
| IA com metadados | ✅ código | Título/descrição, sem timestamps inventados, aviso explícito |
| Música comercial | ➖ | YouTube Music não tem API pública; links oficiais + referências salvas |

## 4. Backend

| Área | Status |
|---|---|
| Fastify 5 + Prisma 7 + PostgreSQL 17 | ✅ |
| 38 modelos, 4 migrações, seed | ✅ |
| Auth Argon2id + JWT + refresh rotativo com detecção de reuso | ✅ testado |
| OAuth Google (PKCE, state único, tokens AES-256-GCM) | ✅ testado com mocks e banco |
| Isolamento por usuário (404) | ✅ testado com Postgres real |
| Economia server-authoritative + ledger idempotente | ✅ testado, inclusive concorrência |
| Missões, loja, inventário, recompensas pessoais | ✅ |
| Biblioteca, conhecimento, quiz, progresso, histórico | ✅ |
| IA com adapters e validação da saída | ✅ código |
| YouTube Data API oficial | ✅ código |
| Upload de SRT/VTT | ✅ |
| Exportar / excluir conta | ✅ testado |
| Supabase RLS (alternativa) | 🟡 escrito; não executado |

## 5. Política do YouTube e economia

Regra aplicada no núcleo, na API e no app:

- Assistir, curtir, compartilhar, inscrever-se, comentar ou interagir com o player **não gera XP nem moedas**.
- O player não dispara nenhuma recompensa.
- A API recusa atividades `watch_*` e aliases (`like`, `share`, `subscribe`, `comment`) com erro de política.
- Missões foram reescritas para atividades próprias do MIND: notas, mapas mentais, quizzes, aplicação, projetos.
- Recompensas continuam existindo para esforço independente (missões, projetos, aplicação), com ledger no servidor.

## 6. Verificação executada

| Comando | Resultado |
|---|---|
| `npx vitest run` (com `TEST_DATABASE_URL`) | **205/205** |
| `npx vitest run` (sem banco) | 169 passam, 36 pulados |
| `npm run typecheck -w @mind/core` | ✅ |
| `npm run typecheck -w @mind/api` | ✅ |
| `npx tsc --noEmit` em `apps/mobile` (com `noUnusedLocals`) | ✅ |
| `npx expo export --platform android` | ✅ bundle Android pelo Metro |
| `apps/mobile/tests/youtubePublic.test.ts` | ✅ 4/4 (parser, busca, canais, feeds) |
| Feeds reais dos 25 canais (teste temporário com `fetch`) | ✅ 25/25 com 15 vídeos reais cada |
| `gradlew assembleRelease` (Windows, `CMAKE_OBJECT_PATH_MAX=240` + staging curto) | ✅ APK 0.2.0 arm64-v8a de release, 40 MB, assinatura v2 verificada |
| `npm run test -w @mind/api` em Postgres real | ✅ 124/124 |

## 7. Não verificado / bloqueado

- Execução em Android/iOS real ou emulador (sem emulador/JDK no ambiente de trabalho original).
- Busca completa no YouTube e reprodução em aparelho: os feeds públicos dos 25 canais foram verificados no código do app contra o youtube.com, mas não houve execução em Android/emulador neste ambiente. A busca completa no YouTube exige `YOUTUBE_API_KEY`.
- Fluxo OAuth ao vivo com o Google (sem credenciais e conta de teste).
- Chamadas reais de IA (sem chave de provedor).
- IPA de iOS (exige macOS/Xcode ou EAS com conta Apple).
- APK assinado para loja (o atual usa debug keystore).
- RLS do Supabase (sem projeto/CLI).
- Sincronização automática app↔servidor da biblioteca/economia.
- Eventos de reprodução do embed do YouTube (play/pause/tempo) para retomar progresso dentro do app.
- `expo-doctor`: 19/20. Única pendência: `react` 19.3.1 em vez de 19.3.0 (patch esperado pelo SDK 58); uma cópia única de React foi preferida a uma duplicata nativa.

## 8. Credenciais necessárias

| Recurso | Variável (backend) |
|---|---|
| YouTube real | `YOUTUBE_API_KEY` |
| Conta Google | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `GOOGLE_TOKEN_ENCRYPTION_KEY` |
| IA | `OPENAI_API_KEY` ou `ANTHROPIC_API_KEY` ou `GEMINI_API_KEY` |
| Banco | `DATABASE_URL` |
| Auth MIND | `JWT_ACCESS_SECRET` |
| Builds | conta Expo/EAS, Apple Developer, Google Play |
| Supabase | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (alternativa) |

Passo a passo: [INTEGRATION_SETUP.md](INTEGRATION_SETUP.md).

## 9. Conclusão honesta

A Fase 2 conectou o app existente ao conteúdo real do YouTube em código (busca, canais, miniaturas, paginação, player oficial), adicionou OAuth Google no backend e no app, IA com contexto real e modo de metadados declarado, integração musical externa honesta e a correção de política da economia. A versão 0.2.0 acrescenta vídeos reais do YouTube no app sem chave (feeds públicos oficiais de 25 canais + embed oficial), mantendo a busca completa via YouTube Data API v3 quando `YOUTUBE_API_KEY` estiver no servidor. O que ainda não foi exercitado ao vivo depende de credenciais que não estão nesta máquina; isso está listado acima, não escondido.
