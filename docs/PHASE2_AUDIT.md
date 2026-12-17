# MIND — Fase 2: auditoria do projeto existente

Data: 17/12/2026. Auditoria feita sobre o código em `apps/mobile`, `packages/core` e `services/api`.

## Stack encontrada

| Item | Realidade |
|---|---|
| Mobile | Expo SDK 58, React Native 0.88, TypeScript, Expo Router (`src/app`) |
| Navegação | 5 abas + stack de 18 fluxos |
| Estado | Zustand com persist em SQLite (`expo-sqlite/kv-store`) |
| Backend | Fastify 5 + Prisma 7 + PostgreSQL 17 (`services/api`) |
| Banco | 38 modelos, migração, seed |
| Auth | E-mail/senha (Argon2id), JWT curto, refresh rotativo com detecção de reuso |
| IA | Adapters no backend (OpenAI-compatible, Anthropic, Gemini) + fallback local extrativo no app |
| YouTube | Gateway oficial no backend (search/videos/channels, paginação, cache, quota) e embed oficial no player |
| Música | Player local com faixas próprias; sem API pública do YouTube Music |
| Env | `apps/mobile/.env.example` (`EXPO_PUBLIC_API_URL`), `services/api/.env.example` |

## 1. Já implementado e funcionando

- Design system Quiet Interface, navegação, onboarding, biblioteca, notas, coleções, conceitos e conexões.
- Economia local com ledger, idempotência, limites e testes; API de economia com transação e testes.
- Missões, loja, inventário, equipamentos, mascotes, árvore de conhecimento, recompensas pessoais.
- Mind AI com resumo, mapa, chat, explicação, quiz, aplicar hoje e comparação em modo local extrativo.
- Player de clipe local (`expo-video`) e música local (`expo-audio`).
- Backend completo: auth, biblioteca, progresso, conhecimento, quiz, missões, economia, loja, IA, transcrições, música.
- 147 testes (62 core, 16 app, 69 API), typecheck limpo e bundle Android.

## 2. Implementado apenas visualmente

- Nada é puramente decorativo nas telas principais: os botões têm ações.
- **Mas** grande parte das ações usa o catálogo de demonstração, não serviços reais.
- Itens comprados sem efeito: poções e cosméticos (entram no inventário, não fazem nada).
- Personalização do personagem além de equipamentos (cabelo/roupas) não existe.
- Ovos/chocar: o inventário suporta, o fluxo não existe.

## 3. Parcialmente funcionando

| Área | O que falta |
|---|---|
| YouTube no app | O backend integra; as telas do app ainda usam `VIDEOS` demo |
| Player real | O embed existe, mas nunca recebe um `youtubeId` real do app |
| Busca | Filtra o catálogo local; não chama a API |
| Explorar | Categorias filtram o catálogo local |
| Home | "Descobertas" vêm do recomendador local sobre dados demo |
| IA | Funciona no modo local extrativo; provedor real depende de chave |
| Transcrição | Upload SRT/VTT existe no app e na API; sem fonte oficial de terceiros |
| Conta | Login/logout/refresh no app; biblioteca e economia ainda não sincronizam com o servidor |
| Música | Player local real; sem serviço comercial |
| Google/YouTube | Sem OAuth, sem inscrições, sem canais do usuário |

## 4. Precisa de integração externa

- `YOUTUBE_API_KEY` para pesquisa/metadados reais.
- `GOOGLE_OAUTH_CLIENT_ID` / `SECRET` para conta Google e inscrições.
- Chave de provedor de IA para o Mind AI generativo.
- Serviço musical com SDK/licença se quiser reprodução comercial.
- Conta Expo/EAS, Apple e Google para distribuição.

## 5. Precisa ser desenvolvido

1. Camada de conteúdo do app que consome a API real, com cache TTL e estados explícitos.
2. Miniaturas e canais reais nos componentes.
3. Paginação de busca no app.
4. Player com ID real, erros de disponibilidade e link para o YouTube oficial.
5. OAuth Google no backend + tela de conexão + "Meus canais".
6. IA recebendo metadados reais do vídeo e modo limitado quando só há título/descrição.
7. Música com links externos honestos e referências salvas.
8. Correção de política: **nenhuma recompensa por assistir, curtir, compartilhar, inscrever-se ou interagir com o YouTube**.
9. Sincronização app↔servidor da biblioteca/economia.

## 6. Decisões desta fase

- Manter Expo + Fastify + Prisma + Postgres. Nada justifica trocar.
- O app fala só com a API do MIND; chaves ficam no servidor.
- Sem `YOUTUBE_API_KEY`, o app mostra o estado de configuração e o catálogo demo **rotulado**, nunca resultados fingidos.
- Sem transcrição, a IA só analisa título/descrição com aviso explícito.
- OAuth Google é opcional; a busca pública continua com API key.
- Reprodução do YouTube sempre pelo embed oficial, com Referer correto.
