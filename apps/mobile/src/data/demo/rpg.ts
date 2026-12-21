import type { Equipment, EquipmentSlot, Pet, Rarity } from '@mind/core';

/**
 * DEMO RPG CATALOG. Monochrome by design: rarity is expressed with line weight,
 * labels and border style, not rainbow colors. Gold appears only on coins and
 * the legendary hairline.
 */

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  cape: 'Capas',
  weapon: 'Armas',
  amulet: 'Amuletos',
  book: 'Livros',
  accessory: 'Acessórios',
  special: 'Itens especiais',
  head: 'Cabeça',
  armor: 'Vestimentas',
  shield: 'Escudos',
  ring: 'Anéis',
};

export const EQUIPMENT: Equipment[] = [
  { id: 'eq-cape-apprentice', name: 'Capa do Aprendiz', slot: 'cape', rarity: 'common', description: 'Tecido simples, sem brasão. O começo de tudo.', priceCoins: 120, artKey: 'cape', unlockCondition: 'Disponível desde o início', minLevel: 1 },
  { id: 'eq-cape-thinker', name: 'Capa do Pensador', slot: 'cape', rarity: 'rare', description: 'Longa o suficiente para guardar silêncio.', priceCoins: 450, artKey: 'cape', unlockCondition: 'Nível 4 ou compra na loja', minLevel: 4 },
  { id: 'eq-cape-night', name: 'Capa da Noite', slot: 'cape', rarity: 'epic', description: 'Para caminhar quando todos dormem.', priceCoins: 760, artKey: 'cape', unlockCondition: 'Nível 6 ou compra na loja', minLevel: 6 },
  { id: 'eq-glasses', name: 'Óculos de Observação', slot: 'head', rarity: 'uncommon', description: 'Não aumentam a visão. Aumentam a atenção.', priceCoins: 300, artKey: 'glasses', unlockCondition: 'Disponível na loja', minLevel: 2 },
  { id: 'eq-helmet-attention', name: 'Elmo da Atenção', slot: 'head', rarity: 'rare', description: 'Protege o único recurso que não volta.', priceCoins: 460, artKey: 'helmet', unlockCondition: 'Nível 4 ou compra na loja', minLevel: 4 },
  { id: 'eq-armor-practice', name: 'Armadura da Prática', slot: 'armor', rarity: 'epic', description: 'Marcas de uso são o brasão.', priceCoins: 820, artKey: 'armor', unlockCondition: 'Nível 6 ou compra na loja', minLevel: 6 },
  { id: 'eq-mantle-winter', name: 'Manto de Inverno', slot: 'armor', rarity: 'uncommon', description: 'Leve no peso, quente de verdade.', priceCoins: 260, artKey: 'armor', unlockCondition: 'Disponível na loja', minLevel: 2 },
  { id: 'eq-sword-clarity', name: 'Espada da Clareza', slot: 'weapon', rarity: 'rare', description: 'Corta uma ideia ruim antes que ela cresça.', priceCoins: 520, artKey: 'sword', unlockCondition: 'Nível 4 ou compra na loja', minLevel: 4 },
  { id: 'eq-staff-silence', name: 'Cajado do Silêncio', slot: 'weapon', rarity: 'epic', description: 'Nem todo poder faz barulho.', priceCoins: 900, artKey: 'staff', unlockCondition: 'Nível 7 ou compra na loja', minLevel: 7 },
  { id: 'eq-shield-patience', name: 'Escudo da Paciência', slot: 'shield', rarity: 'uncommon', description: 'A melhor defesa contra a pressa.', priceCoins: 240, artKey: 'shield', unlockCondition: 'Disponível na loja', minLevel: 2 },
  { id: 'eq-ring-return', name: 'Anel do Retorno', slot: 'ring', rarity: 'rare', description: 'Para voltar quando o caminho se perde.', priceCoins: 410, artKey: 'ring', unlockCondition: 'Nível 3 ou compra na loja', minLevel: 3 },
  { id: 'eq-amulet-curiosity', name: 'Amuleto da Curiosidade', slot: 'amulet', rarity: 'legendary', description: 'Pergunta antes de acreditar. Escuta antes de responder.', priceCoins: 1200, artKey: 'amulet', unlockCondition: 'Nível 8 ou compra na loja', minLevel: 8 },
  { id: 'eq-compass-mind', name: 'Bússola Mental', slot: 'amulet', rarity: 'rare', description: 'Aponta para o que você ainda não entendeu.', priceCoins: 380, artKey: 'compass', unlockCondition: 'Nível 3 ou compra na loja', minLevel: 3 },
  { id: 'eq-book-dialectic', name: 'Caderno de Dialética', slot: 'book', rarity: 'common', description: 'Margens largas para perguntas que ainda não têm resposta.', priceCoins: 140, artKey: 'book', unlockCondition: 'Disponível na loja', minLevel: 1 },
  { id: 'eq-book-codex', name: 'Códice das Ideias', slot: 'book', rarity: 'rare', description: 'Reúne argumentos testados em prática real.', priceCoins: 420, artKey: 'book', unlockCondition: 'Nível 4 ou compra na loja', minLevel: 4 },
  { id: 'eq-book-atlas', name: 'Atlas do Pensamento', slot: 'book', rarity: 'epic', description: 'Conecta áreas distantes em um mesmo mapa.', priceCoins: 780, artKey: 'book', unlockCondition: 'Nível 7 ou compra na loja', minLevel: 7 },
  { id: 'eq-acc-lantern', name: 'Lanterna do Viajante', slot: 'accessory', rarity: 'uncommon', description: 'Luz baixa o bastante para não ofuscar o caminho.', priceCoins: 240, artKey: 'lantern', unlockCondition: 'Disponível na loja', minLevel: 2 },
  { id: 'eq-acc-astrolabe', name: 'Astrolábio de Bolso', slot: 'accessory', rarity: 'rare', description: 'Mede distância entre teoria e ação.', priceCoins: 480, artKey: 'astrolabe', unlockCondition: 'Nível 5 ou compra na loja', minLevel: 5 },
  { id: 'eq-acc-hourglass', name: 'Ampulheta Silenciosa', slot: 'accessory', rarity: 'epic', description: 'Marca blocos de estudo sem alarme.', priceCoins: 740, artKey: 'hourglass', unlockCondition: 'Nível 6 ou compra na loja', minLevel: 6 },
  { id: 'eq-spec-monolith', name: 'Fragmento do Monólito', slot: 'special', rarity: 'epic', description: 'Pedra fosca gravada com constância de prática.', priceCoins: 960, artKey: 'monolith', unlockCondition: 'Nível 5 — constância de prática', minLevel: 5 },
  { id: 'eq-spec-seal', name: 'Selo da Síntese', slot: 'special', rarity: 'legendary', description: 'Emblema discreto reservado a quem transforma saber em obra.', priceCoins: 1400, artKey: 'seal', unlockCondition: 'Nível 8 — síntese em múltiplas áreas', minLevel: 8 },
];

export const PETS: Pet[] = [
  { id: 'pet-cat-shadow', name: 'Gato Sombra', species: 'cat', rarity: 'common', description: 'Dorme em cima dos livros que você deveria ler.', priceCoins: 300, artKey: 'cat' },
  { id: 'pet-owl-athena', name: 'Coruja Atena', species: 'owl', rarity: 'uncommon', description: 'Vê no escuro. Espera antes de opinar.', priceCoins: 500, artKey: 'owl' },
  { id: 'pet-fox-gray', name: 'Raposa Cinza', species: 'fox', rarity: 'rare', description: 'Curiosa sem ser imprudente.', priceCoins: 800, artKey: 'fox' },
  { id: 'pet-raven-memory', name: 'Corvo Memória', species: 'raven', rarity: 'rare', description: 'Lembra do que você jurou que ia fazer.', priceCoins: 750, artKey: 'raven' },
  { id: 'pet-deer-patient', name: 'Cervo Paciente', species: 'deer', rarity: 'epic', description: 'Atravessa a floresta sem pressa e sem perder o caminho.', priceCoins: 1100, artKey: 'deer' },
  { id: 'pet-fish-moon', name: 'Peixe Lunar', species: 'fish', rarity: 'uncommon', description: 'Nada no escuro sem precisar de luz.', priceCoins: 450, artKey: 'fish' },
];

export const EQUIPMENT_BY_ID: Record<string, Equipment> = Object.fromEntries(
  EQUIPMENT.map((item) => [item.id, item]),
);

export const PET_BY_ID: Record<string, Pet> = Object.fromEntries(PETS.map((pet) => [pet.id, pet]));

export interface EggItem {
  id: string;
  name: string;
  kind: 'egg';
  rarity: Rarity;
  description: string;
  priceCoins: number;
  hatchesIntoPetId: string;
  artKey: string;
}

export const EGGS: EggItem[] = [
  {
    id: 'egg-obsidian',
    name: 'Ovo de Obsidiana',
    kind: 'egg',
    rarity: 'common',
    description: 'Superfície fria e polida. Choca um companheiro de vigília.',
    priceCoins: 220,
    hatchesIntoPetId: 'pet-cat-shadow',
    artKey: 'egg',
  },
  {
    id: 'egg-lunar',
    name: 'Ovo Lunar',
    kind: 'egg',
    rarity: 'uncommon',
    description: 'Brilho pálido nas bordas. Guarda uma criatura noturna.',
    priceCoins: 360,
    hatchesIntoPetId: 'pet-fish-moon',
    artKey: 'egg',
  },
  {
    id: 'egg-archive',
    name: 'Ovo do Arquivo',
    kind: 'egg',
    rarity: 'rare',
    description: 'Linhas gravadas como índice antigo. Choca uma ave atenta.',
    priceCoins: 580,
    hatchesIntoPetId: 'pet-owl-athena',
    artKey: 'egg',
  },
];

export const EGG_BY_ID: Record<string, EggItem> = Object.fromEntries(EGGS.map((egg) => [egg.id, egg]));

export interface PetStyleOption {
  id: string;
  label: string;
  description: string;
}

export const PET_STYLES: readonly PetStyleOption[] = [
  { id: 'classic', label: 'Clássico', description: 'Traço limpo original' },
  { id: 'halo', label: 'Aura sutil', description: 'Anel fino de presença' },
  { id: 'crest', label: 'Brasão', description: 'Marca geométrica discreta' },
] as const;

export const POTIONS = [
  { id: 'potion-focus', name: 'Poção de Foco', description: 'Um lembrete de 25 minutos. Sem efeito mágico.', priceCoins: 80 },
  { id: 'potion-rest', name: 'Poção de Descanso', description: 'Permissão para parar sem culpa.', priceCoins: 60 },
] as const;

export const COSMETICS = [
  { id: 'cosmetic-midnight', name: 'Tema Meia-noite', description: 'Um preto um pouco mais fundo.', priceCoins: 350 },
  { id: 'cosmetic-hairline', name: 'Moldura Linha Fina', description: 'Para quem acha que uma borda já é muita coisa.', priceCoins: 200 },
] as const;

export interface RewardPreset {
  id: string;
  title: string;
  costCoins: number;
  icon: string;
}

export const DEFAULT_PERSONAL_REWARDS: RewardPreset[] = [
  { id: 'reward-coffee', title: 'Pausa para café especial', costCoins: 80, icon: 'coffee' },
  { id: 'reward-game', title: '1h de videogame / lazer', costCoins: 150, icon: 'game' },
  { id: 'reward-series', title: 'Assistir filme ou série', costCoins: 200, icon: 'film' },
];
