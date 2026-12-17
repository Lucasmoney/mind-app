# MIND — Atualizações e GitHub

Este documento explica como uma mudança no código chega ao usuário, o que pode ser atualizado sem novo APK e o que exige uma nova versão nativa.

## 1. Dois tipos de atualização

| Mudança | Como atualiza | Precisa de novo APK? |
|---|---|---|
| Tela, texto, lógica JS/TS, estilo, assets, correções | **OTA** via EAS Update + `expo-updates` | Não |
| Novo módulo nativo, permissão, SDK, ícone, splash, nome do pacote, configuração nativa | **Novo APK/IPA** | Sim |
| Backend, banco, chaves | Deploy da API (não passa pelo app) | Não |

O OTA entrega apenas JavaScript e assets. Ele nunca altera código nativo. O `runtimeVersion` (política `appVersion`) garante que uma atualização só chegue a um APK compatível: **quando houver mudança nativa, suba `version` em `apps/mobile/app.json` e gere um novo APK**.

## 2. Como o app recebe atualizações

```
Você edita → git push na main
   → GitHub Actions: CI (tipos + testes + bundle)
   → GitHub Actions: eas update --channel production
   → EAS Update publica o bundle
   → app do usuário: expo-updates verifica ao abrir (ON_LOAD)
   → baixa em segundo plano → aplica na próxima inicialização
```

- O app também tem **Configurações → Atualizações → Verificar atualização**, que checa, baixa e oferece “Reiniciar e aplicar”.
- Se o download falhar, o app continua na versão embutida. O `expo-updates` tem proteção anti-brick: nunca troca para um bundle que não inicia.
- O código atual está configurado para **desligar o OTA quando `EAS_PROJECT_ID` não existe** (`app.config.ts`). Assim o build local não aponta para uma URL quebrada.

## 3. Configuração única (o que só você pode fazer)

Nesta máquina não há remote do GitHub, `gh` instalado nem login no Expo. Os passos abaixo precisam da sua conta.

### 3.1 Criar o repositório no GitHub

1. Crie um repositório vazio em <https://github.com/new> (ex.: `mind`).
2. No projeto:
   ```powershell
   git remote add origin https://github.com/SEU-USUARIO/mind.git
   git branch -M main
   git push -u origin main
   ```
   Se o Git pedir credenciais, use o Git Credential Manager ou um token pessoal com escopo de repositório.

### 3.2 Criar o projeto no Expo/EAS

```powershell
cd apps/mobile
npx eas-cli@latest login          # sua conta Expo
npx eas-cli@latest init           # vincula o app e mostra o project ID
```

Anote o **project ID** (`xxxxxxxx-...`). O arquivo `app.config.ts` lê esse valor da variável de ambiente `EAS_PROJECT_ID`, então não é preciso colar segredo no código.

### 3.3 Configurar o GitHub

Em **Settings → Secrets and variables → Actions**:

| Tipo | Nome | Valor |
|---|---|---|
| Secret | `EXPO_TOKEN` | Token criado em <https://expo.dev/settings/access-tokens> |
| Variable | `EAS_PROJECT_ID` | ID do projeto EAS |

Sem esses dois valores, os workflows de OTA e de APK falham de forma explícita.

### 3.4 Gerar o primeiro APK com OTA habilitado

O APK que já existe foi compilado **antes** desta configuração e não consegue receber OTA. Gere um novo:

- GitHub → **Actions → Android APK release → Run workflow** (ou crie uma tag `v0.2.0`), **ou**
- localmente:
  ```powershell
  $env:EAS_PROJECT_ID="seu-project-id"
  cd apps/mobile
  npx expo prebuild --platform android
  cd android
  .\gradlew.bat assembleRelease
  ```

Instale esse APK no celular. A partir dele, as atualizações OTA funcionam.

## 4. Fluxo do dia a dia

```powershell
git add .
git commit -m "feat: ajuste na busca"
git push
```

- Se só JS/assets mudou: o workflow **Publish OTA update** publica no canal `production`.
- O usuário recebe ao abrir o app (ou manualmente em Configurações → Atualizações).
- Se mudou algo nativo: suba `version` em `app.json`, gere um novo APK e distribua (GitHub Releases ou loja).

Publicação manual do OTA:

```powershell
cd apps/mobile
npx eas-cli@latest update --channel production
```

## 5. Rollback

- A atualização embutida no APK é o último recurso.
- No painel do Expo/EAS: desfaça ou republique um update anterior.
- CLI: `npx eas-cli@latest update:rollback` (consulte os grupos publicados).
- O app mantém a execução anterior se a nova falhar na inicialização.

## 6. Distribuição do APK

- **GitHub Releases:** o workflow `android-release.yml` anexa o APK à release quando você cria uma tag `v*`.
- **Play Store:** exige conta de desenvolvedor, assinatura própria e revisão. O APK atual usa a chave de debug do template: serve para testes, não para loja.
- **iOS:** exige macOS/Xcode ou EAS Build com conta Apple; o OTA funciona do mesmo jeito em builds de produção.

## 7. Regras e cuidados

- Nunca coloque `EXPO_TOKEN`, chaves do YouTube, Google ou IA no repositório ou em `EXPO_PUBLIC_*`.
- O `EXPO_TOKEN` é um segredo de CI: se vazar, revogue em expo.dev.
- Não publique OTA com mudança nativa: o runtime version impede, mas não conte com isso como plano.
- Teste o OTA em um APK de release, não no Expo Go (no Expo Go `expo-updates` fica desligado).
- O GitHub Actions roda em Linux; o limite de caminho do Windows não afeta o CI.
- O APK gerado pelo workflow é assinado com debug keystore (o mesmo padrão do template). Para produção, configure um keystore de release em `android/app/build.gradle` via secrets.

## 8. Estado atual

| Item | Estado |
|---|---|
| `expo-updates` instalado e configurado | ✅ |
| Tela de atualização no app | ✅ (desligada em Expo Go/dev) |
| Workflows de CI, OTA e APK | ✅ escritos |
| Repositório no GitHub | ⛔ precisa da sua conta/repo |
| Projeto EAS + `EXPO_TOKEN` + `EAS_PROJECT_ID` | ⛔ precisa da sua conta Expo |
| Primeiro APK com OTA habilitado | ⛔ depende dos dois acima |
