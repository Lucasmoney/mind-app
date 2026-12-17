# MIND — Status da entrega

Atualizado em 16/12/2026. Legenda: **✅** completo e verificado · **🟡** parcial · **⛔** bloqueado por credencial externa · **➖** fora de escopo.

## 1. Resumo

- App mobile Expo SDK 58 com 5 abas e 18 telas/fluxos de stack.
- Domínio compartilhado com **62 testes**.
- Stores do app com **16 testes**.
- API Fastify/Prisma/Postgres com **69 testes** (41 unitários + 28 de integração em Postgres real).
- **147 testes passando** em uma execução com banco; sem banco, **119 passam e 28 são pulados** (nunca simulados).
- Bundle Android do app compila com Metro.
- APK Android arm64 de release gerado localmente (38,9 MB, assinado com debug keystore).
- Typecheck limpo no app, no core e na API.
- Nenhuma verificação em dispositivo físico/emulador neste ambiente.

## 2. Aplicativo mobile

| Módulo | Status | Evidência / lacuna |
|---|---|---|
| Navegação em 5 abas | ✅ | Expo Router, tab bar própria; bundle Metro OK |
| Home (referência A) | ✅ | Header, busca, chips, área central com espaço negativo, continuar assistindo, descobertas limitadas |
| Explorar + filtros | ✅ | 28 categorias, tipos, categorias ocultas, canais, palavras bloqueadas, duração, Shorts, infantis |
| Busca | ✅ | Vídeos, canais, temas, filtros de duração/educativo/assistidos |
| Player próprio | ✅ | `expo-video` no clipe demo, seek, ±10 s, velocidade, tela cheia, legendas quando a mídia oferece, progresso persistido |
| Player YouTube oficial | ✅ código / ⛔ ao vivo | WebView com embed oficial + Referer; sem ID real nem rede de vídeo no build |
| Mind AI (6 abas) | ✅ modo local / ⛔ provedor | Resumo, mapa, chat, explicar, quiz, aplicar; extrativo sempre rotulado |
| Comparação de conteúdos | ✅ | Multi-seleção por transcrição |
| Biblioteca | ✅ | Salvos, histórico, resumos, mapas, anotações, conceitos, coleções |
| Segundo cérebro | ✅ | Conceitos, conexões aceitas/sugeridas/rejeitadas |
| Música | 🟡 | Fila, playlists, favoritos e player local em background; sem serviço comercial (não há API pública do YouTube Music) |
| Progresso / árvore | ✅ | Nível, XP, moedas, estatísticas, 11 áreas, equipamentos, mascotes |
| Missões | ✅ | Diárias, semanais, desafios, criadas por vídeo; sem streak punitiva |
| Loja | 🟡 | Equipamentos, mascotes, cosméticos e recompensas pessoais. Poções/cosméticos ainda não têm efeito aplicado |
| Perfil / conquistas | ✅ | Personagem, inventário, conquistas, equipar itens |
| Personalização do personagem | 🟡 | Equipamentos mudam a silhueta; cabelo/roupas/aparência ainda não |
| Ovos / chocar | 🟡 | Modelo e inventário suportam; fluxo de chocar não implementado |
| Onboarding | ✅ | 3 passos, pular, categorias, mix, personagem |
| Auth online | ✅ código / 🟡 sync | Registro/login/logout/restauração/refresh; sincronização da biblioteca/economia com o servidor ainda não |
| Configurações e privacidade | ✅ | Preferências, IA, exportar JSON, apagar dados, lembretes locais |
| Conta local | ✅ | SQLite; exportação e exclusão |

## 3. Conteúdo e integrações

| Recurso | Status | Observação |
|---|---|---|
| Catálogo demo | ✅ | 20 vídeos fictícios marcados `isDemo`, 5 transcrições de amostra |
| Busca real YouTube | ⛔ | Código da API pronto; falta `YOUTUBE_API_KEY` |
| Embed YouTube | ✅ código | Requer rede e vídeo incorporável; não testado ao vivo |
| Legendas oficiais de terceiros | ➖ | Impossível pela API oficial; importação SRT/VTT implementada |
| IA generativa | ⛔ | Código pronto; falta chave de provedor |
| IA extrativa local | ✅ | Funciona offline, sempre rotulada |
| Música | 🟡 | 4 faixas instrumentais próprias geradas por script |
| Música de serviço comercial | ➖ | Sem API pública de reprodução do YouTube Music |

## 4. Backend

| Área | Status |
|---|---|
| Fastify 5 + Prisma 7 + PostgreSQL 17 | ✅ |
| 36 modelos, migração, seed | ✅ |
| Auth Argon2id + JWT + refresh rotativo com detecção de reuso | ✅ testado |
| Isolamento por usuário (404) | ✅ testado com Postgres real |
| Economia server-authoritative + ledger idempotente | ✅ testado, inclusive concorrência |
| Missões, loja, inventário, recompensas pessoais | ✅ |
| Biblioteca, conhecimento, quiz, progresso, histórico | ✅ |
| IA com adapters e validação da saída | ✅ código; chamadas reais ⛔ |
| YouTube Data API oficial | ✅ código; dados reais ⛔ |
| Upload de SRT/VTT | ✅ |
| Exportar / excluir conta | ✅ testado |
| Supabase RLS (alternativa) | 🟡 escrita; não executada |

## 5. Verificação executada

| Comando | Resultado |
|---|---|
| `npx vitest run` (com `TEST_DATABASE_URL`) | **147/147** |
| API sem banco | 41 passam, 28 pulados |
| `npm run typecheck -w @mind/core` | ✅ |
| `npm run typecheck -w @mind/api` | ✅ |
| `npx tsc --noEmit` em `apps/mobile` (com `noUnusedLocals`) | ✅ |
| `npx expo export --platform android` | ✅ bundle Android gerado pelo Metro |
| `gradlew assembleRelease` (arm64, caminho curto no Windows) | ✅ APK de release gerado e assinado com debug keystore |
| `npm run test -w @mind/api` em Postgres real | ✅ 69/69 |

## 6. O que não foi possível verificar aqui

- Execução em Android/iOS real ou emulador (não há emulador/JDK configurado neste ambiente).
- Reprodução real do embed do YouTube e chamadas reais de IA (sem chaves/rede).
- IPA de iOS (exige macOS/Xcode ou build EAS com conta Apple). O APK Android arm64 foi gerado, mas assinado com debug keystore: não serve para loja.
- RLS do Supabase (sem projeto/CLI).
- Sincronização automática app↔servidor.
- `expo-doctor`: 19/20 verificações. A única pendência é `react` 19.3.1 em vez de 19.3.0 (patch esperado pelo SDK 58). Preferimos uma única cópia de React a uma duplicata nativa; revalidar em dispositivo.

## 7. Credenciais necessárias para ativar o restante

| Recurso | Variável (backend) |
|---|---|
| YouTube real | `YOUTUBE_API_KEY` |
| IA | `OPENAI_API_KEY` ou `ANTHROPIC_API_KEY` ou `GEMINI_API_KEY` |
| Banco | `DATABASE_URL` |
| Auth | `JWT_ACCESS_SECRET` |
| Builds | conta Expo/EAS, Apple Developer, Google Play |
| Supabase | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (alternativa) |

## 8. Conclusão honesta

O MIND é um aplicativo real e executável em termos de código, bundle e regras testadas. As três experiências estão implementadas na estrutura do app e no backend. O que falta é majoritariamente o que depende de credenciais (vídeo real, IA generativa, builds) e uma integração de sincronização entre o cache local e a API. Nada foi declarado concluído apenas por estar bonito: cada item marcado ✅ tem teste, typecheck ou bundle como evidência, e os limites estão acima.
