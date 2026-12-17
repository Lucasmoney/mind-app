# MIND — Quiet Interface

> O design é o que sobra quando você remove o que não ajuda a pensar.

Uma interface monocromática, silenciosa e editorial. O conteúdo tem espaço; os controles aparecem quando são necessários. A gamificação não vaza para as telas de conhecimento.

## 1. Princípios

1. **Menos é mais, de verdade.** Remover antes de adicionar. Espaço vazio é parte da composição.
2. **Uma cor de acento.** Dourado apenas em moedas e recompensas. O resto é preto, cinza e branco.
3. **Tipografia carrega a hierarquia.** Tamanho, peso e espaço antes de caixas e sombras.
4. **Linhas, não cartões.** Divisores de 1px organizam mais do que dez cards.
5. **Movimento explica.** Nada anima só para parecer vivo. Sem confete, sem explosão.
6. **Gamificação é contexto.** XP, moedas e níveis aparecem em progresso, missões, perfil e loja.
7. **O player é do vídeo.** Mind AI é discreto; a tela não compete com o que está tocando.
8. **Acessível por padrão.** Contraste, escala de fonte, rótulos e áreas de toque.

## 2. Cor

| Token | Valor | Uso |
|---|---|---|
| `black` | `#000000` | Fundo principal |
| `surface` | `#090909` | Superfícies, cards, inputs |
| `raised` | `#111111` | Mensagens do usuário, itens |
| `elevated` | `#151515` | Toasts, avatares |
| `line` | `#1E1E1E` | Divisores e bordas discretas |
| `lineStrong` | `#2A2A2A` | Bordas com função |
| `text` | `#FFFFFF` | Texto principal |
| `textSecondary` | `#BDBDBD` | Texto de apoio |
| `textMuted` | `#777777` | Metadados e legendas |
| `gold` | `#C6A46A` | Moedas e recompensas |
| `goldDim` | `#8A7048` | Borda de item lendário |
| `danger` | `#C58B80` | Erro destrutivo, dessaturado |
| `positive` | `#9BB095` | Confirmação rara |

Proibido: neon, gradientes coloridos, roxo vibrante, azul elétrico, verde fluorescente, glassmorphism exagerado, glow.

## 3. Tipografia

Família: **Inter** (400, 500, 600 + 300 para usos raros). Alternativas aceitáveis: SF Pro Display, Geist, Helvetica Neue.

| Variante | Tamanho / linha | Peso | Uso |
|---|---|---|---|
| `display` | 34 / 40 | 400 | Momento editorial raro |
| `title` | 26 / 32 | 400 | Título de tela |
| `heading` | 20 / 26 | 500 | Título de seção, nome |
| `subheading` | 17 / 24 | 500 | Subtítulo, ideia central |
| `body` | 15 / 22 | 400 | Texto |
| `bodyStrong` | 15 / 22 | 500 | Ênfase |
| `small` | 13 / 19 | 400 | Secundário |
| `caption` | 12 / 17 | 400 | Metadados |
| `micro` | 10 / 14 | 500 | Rótulos com `letterSpacing: 1.2` |
| `label` | 12 / 16 | 500 | Marca, `letterSpacing: 3` |

Escala máxima de fonte: 1.8× (Dynamic Type respeitado, sem quebrar a tela).

## 4. Espaço, raio e layout

- Escala: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 48 · 64.
- Raio: 6 (micro), 10 (input), 14 (card), 20 (sheet), 999 (pill).
- Margem lateral: **20**.
- Header: **56**.
- Tab bar: **54** + safe area; mini player: **44**.
- Largura máxima de conteúdo em tablet: **560**.

## 5. Iconografia

- **Lucide** (equivalente aceito: SF Symbols), traço 1.4–1.8.
- Tamanhos: 13 (inline), 16–19 (ações), 21 (navegação).
- Nunca preencher um ícone só por estilo; preenchimento só indica estado (ex.: coração curtido).

## 6. Componentes

### Text
A única primitiva de texto. Variantes acima, cor explícita quando necessário.

### Button
- Alturas: 34 (sm), 44 (md), 52 (lg); raio pill.
- `primary`: fundo branco, texto preto.
- `secondary`: borda `lineStrong`, texto branco.
- `ghost`: sem borda, texto cinza.
- `danger`: borda e texto `danger`.
- Um botão primário por tela. Estado pressionado: opacidade 0.72, sem escala.

### IconButton
40×40, circular, opcionalmente com borda. Sempre com `accessibilityLabel`.

### Chip
32 de altura, pill. Selecionado: fundo branco, texto preto; não selecionado: borda `lineStrong`, texto `textSecondary`.

### Field
Input de 46, fundo `surface`, borda `line`, raio 14. Ícone à esquerda, ação à direita. Erro em `danger` abaixo.

### Card
Fundo `surface`, borda `line`, raio 14, padding 16. Usado com moderação.

### Sheet
Modal inferior, fundo `surface`, raio superior 20, alça de 34×3, altura máxima 86%.

### ProgressBar
Trilho `line`, altura 2–3, preenchimento branco. Dourado apenas em contexto de recompensa.

### CoinPill
Círculo dourado + número, altura 28. Aparece no header e onde há saldo.

### RarityBadge
Monocromático: comum (cinza), incomum (cinza claro), raro (branco), épico (borda tracejada), lendário (linha dourada fina).

### VideoPoster / VideoRow
Arte procedural monocromática, duração em pill preta, progresso na base. Título em 2 linhas, canal + metadados em `caption`.

### Artwork
Arte generativa a partir de um seed: órbita, horizonte, colunas, onda, grade, pico ou anéis. Sem fotos de terceiros.

### CharacterPortrait
Ilustração vetorial de um andarilho com chapéu, capa e cajado; equipamentos mudam a silhueta. Sem pixel art.

### PetGlyph
Line art de coruja, raposa, gato, corvo, cervo ou peixe. Raridade muda apenas o traço/acento.

### MindMapCanvas
Layout radial puro calculado em `@mind/core`; arestas em SVG, rótulos em texto React Native.

### MiniPlayer
44 de altura acima da tab bar; arte 30, título/artista, play/pause, próxima, linha de progresso. Persiste entre abas.

## 7. Padrões por tela

- **Início**: logo + moedas + avatar; busca; chips; muito espaço; marca central; boas-vindas; um botão; continuar assistindo; no máximo 6 descobertas.
- **Explorar**: header + busca; duas fileiras de chips; curadoria em destaque; lista de descobertas; filtros em sheet.
- **Player**: vídeo no topo; controles discretos; título; canal; três ações; descrição expansível; bloco Mind AI com 4 ações; no máximo 2 relacionados.
- **Mind AI**: abas horizontais; uma tarefa por vez; resultado em texto; modo local sempre rotulado.
- **Progresso**: personagem; nível; barra; duas métricas; estatísticas; árvore; equipamentos; mascotes; três ações.
- **Missões**: sem "streak"; barra de progresso; recompensa; resgatar; desafios.
- **Loja**: grade de itens + recompensas pessoais; nada de roleta.
- **Perfil**: personagem, inventário, conquistas, configurações.

## 8. Movimento

| Token | Duração | Uso |
|---|---|---|
| `fast` | 140 ms | Press, fade de chip |
| `base` | 220 ms | Entrada de sheet, troca de aba |
| `slow` | 360 ms | Transição de stack |

- Stack: fade ou slide nativo; tabs: sem animação chamativa.
- Progresso de XP anima uma vez, curto.
- Proibido: partículas, fogos, shake, contagem regressiva artificial, sons compulsivos.

## 9. Acessibilidade

- Contraste mínimo 4.5:1 para texto; 3:1 para elementos gráficos essenciais.
- `accessibilityLabel` em ícones e ações sem texto.
- Áreas de toque ≥ 44×44 quando possível; mínimo absoluto 24.
- Não depender só de cor: estados usam forma, texto e posição.
- Fontes escaláveis; nada de altura fixa em textos longos.
- Player com controles rotulados e barra de progresso acessível.
- Respeitar "reduzir movimento" quando a animação for adicionada.

## 10. Do / Don't

| Faça | Não faça |
|---|---|
| Muito espaço entre blocos | Preencher vazio com cards |
| Uma ação primária | Cinco botões brancos competindo |
| Dourado só em moedas | Dourado em títulos ou ícones decorativos |
| Linhas de 1px | Sombras pesadas |
| Texto curto e concreto | Copy genérica de "engajamento" |
| Mostrar 4–6 recomendações | Feed infinito |
| Dizer "sem transcrição" | Inventar um resumo |
| Recompensar aplicação | Recompensar tempo de tela |
