# MIND

**Menos distrações. Mais conhecimento. Mais ação.**

Aplicativo mobile que une vídeos com intenção, aprendizagem ativa com IA e um RPG de desenvolvimento pessoal. Feito para Android e iOS com Expo SDK 58, React Native e TypeScript.

## O que é real neste repositório

- App funcional com 5 abas, player, busca, biblioteca, Mind AI, música local, missões, loja, perfil, progresso e configurações.
- Vídeos reais do YouTube no app mesmo sem chave: feeds RSS oficiais + oEmbed de 25 canais acompanhados, reproduzidos no embed oficial. Com `YOUTUBE_API_KEY` no servidor, a busca completa usa a YouTube Data API v3.
- Domínio compartilhado (`@mind/core`) com economia, missões, recomendações, árvore de conhecimento, mapas mentais, quiz e validação de IA.
- API completa com autenticação, PostgreSQL, 38 tabelas, economia server-authoritative e testes.
- Catálogo de demonstração claramente marcado, clipe e faixas próprias geradas por script.

O que depende de chaves externas está em [docs/STATUS.md](docs/STATUS.md).

## Requisitos

- Node 22.13+ (testado com Node 24).
- Docker (para o PostgreSQL da API).
- Expo Go no celular, ou Android Studio/Xcode para build nativo.

## Instalação

```powershell
npm install
```

## Configuração

```powershell
# App: opcional. Sem isso, roda localmente em SQLite.
Copy-Item apps/mobile/.env.example apps/mobile/.env

# API: obrigatório para o servidor subir.
Copy-Item services/api/.env.example services/api/.env
# Gere um segredo e cole em JWT_ACCESS_SECRET:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

No `apps/mobile/.env`, em dispositivo físico use o IP da sua máquina (`http://192.168.x.x:3000`), não `localhost`.

## Rodar

```powershell
# 1. Banco
npm run db:up

# 2. Schema e dados de demonstração
npm run db:deploy -w @mind/api
npm run db:seed -w @mind/api

# 3. API (http://localhost:3000)
npm run api

# 4. App (outro terminal)
npm run mobile
```

Conta demo do backend, **somente desenvolvimento**: `demo@mind.app` / `MindDemo123!`.

Sem a API configurada, o app abre direto e funciona offline com perfil local.

## Testes

```powershell
# Core + app (os testes de integração da API são pulados sem banco)
npm test

# API com Postgres real
docker compose -f services/api/docker-compose.yml up -d
$env:DATABASE_URL="postgresql://mind:mind@localhost:5432/mind_test?schema=public"
npx prisma migrate deploy --schema services/api/prisma/schema.prisma
Remove-Item Env:DATABASE_URL
$env:TEST_DATABASE_URL="postgresql://mind:mind@localhost:5432/mind_test?schema=public"
npm run test -w @mind/api

# Tipos
npm run typecheck
```

Resultado verificado nesta entrega: **205 testes passando** com banco (61 core + 20 app + 124 API). Sem banco, 169 passam e 36 são pulados.

## Builds Android e iOS

O projeto usa Continuous Native Generation: `android/` e `ios/` não são versionados.

```powershell
# Android local (requer JDK + Android SDK)
cd apps/mobile
npx expo prebuild --platform android
npx expo run:android

# iOS local (requer macOS + Xcode)
npx expo prebuild --platform ios
npx expo run:ios
```

Com Expo/EAS (nuvem, precisa de conta):

```powershell
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile preview
```

`apps/mobile/eas.json` já traz os perfis `development`, `preview` e `production`.

### APK já gerado

`deliverables/MIND-0.2.0-arm64.apk` — 40 MB, Android 7+ (minSdk 24), ABI arm64-v8a (celulares Android 64 bits), assinado com a chave de debug do Android. Traz os vídeos reais do YouTube via feeds públicos mesmo sem chave. Serve para instalar e testar no celular; **não é um artefato de loja**. O APK 0.1.0 universal anterior continua em `deliverables/` para aparelhos 32 bits ou emuladores x86. Este APK foi gerado antes da configuração de OTA: para receber atualizações automáticas, gere um novo depois de configurar o EAS ([docs/UPDATES.md](docs/UPDATES.md)). Para instalar:

```powershell
adb install deliverables\MIND-0.2.0-arm64.apk
# ou envie o arquivo para o celular e abra com "Instalar de fontes desconhecidas"
```

Em Windows, caminhos longos podem quebrar o build C++ nativo (MAX_PATH). O build 0.2.0 usou `-DCMAKE_OBJECT_PATH_MAX=240` no `defaultConfig.externalNativeBuild.cmake` do app e `buildStagingDirectory` curto (`C:/b`) também nos módulos nativos (worklets, reanimated, screens, expo-modules-core, expo-sqlite, gesture-handler). Alternativa: copiar o projeto para um caminho curto (ex.: `C:\a`) e rodar o Gradle de lá.

## Estrutura

```
MIND/
├── apps/mobile/          App Expo (src/app, components, features, state, data)
├── packages/core/        Domínio puro e testado
├── services/api/         Fastify + Prisma + PostgreSQL
├── supabase/migrations/  Alternativa gerenciada com RLS
└── docs/
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Visão, princípios, loop e módulos |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Quiet Interface: tokens, tipografia, componentes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Decisões técnicas, camadas e fluxos |
| [docs/DATABASE.md](docs/DATABASE.md) | 38 tabelas, relações e invariantes |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | YouTube, música, IA, banco e Expo com fontes oficiais |
| [docs/INTEGRATION_SETUP.md](docs/INTEGRATION_SETUP.md) | Passo a passo para configurar Google, YouTube, IA e banco |
| [docs/PHASE2_AUDIT.md](docs/PHASE2_AUDIT.md) | Diagnóstico da Fase 2 sobre o projeto existente |
| [docs/SECURITY_PRIVACY.md](docs/SECURITY_PRIVACY.md) | Modelo de segurança, ameaças e limites |
| [docs/STATUS.md](docs/STATUS.md) | O que está completo, parcial ou bloqueado |
| [docs/UPDATES.md](docs/UPDATES.md) | OTA, GitHub Actions e distribuição de novas versões |

## Licença

Código do projeto MIND. Os assets de demonstração (ícones, clipe e faixas) são gerados por `apps/mobile/scripts/generate-assets.mjs`, sem material de terceiros.
