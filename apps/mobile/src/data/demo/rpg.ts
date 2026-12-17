import type { Equipment, Pet } from '@mind/core';

/**
 * DEMO RPG CATALOG. Monochrome by design: rarity is expressed with line weight,
 * labels and border style, not rainbow colors. Gold appears only on coins and
 * the legendary hairline.
 */

export const EQUIPMENT: Equipment[] = [
  { id: 'eq-cape-apprentice', name: 'Capa do Aprendiz', slot: 'cape', rarity: 'common', description: 'Tecido simples, sem brasão. O começo de tudo.', priceCoins: 120, artKey: 'cape' },
  { id: 'eq-cape-thinker', name: 'Capa do Pensador', slot: 'cape', rarity: 'rare', description: 'Longa o suficiente para guardar silêncio.', priceCoins: 450, artKey: 'cape' },
  { id: 'eq-cape-night', name: 'Capa da Noite', slot: 'cape', rarity: 'epic', description: 'Para caminhar quando todos dormem.', priceCoins: 760, artKey: 'cape' },
  { id: 'eq-glasses', name: 'Óculos de Observação', slot: 'head', rarity: 'uncommon', description: 'Não aumentam a visão. Aumentam a atenção.', priceCoins: 300, artKey: 'glasses' },
  { id: 'eq-helmet-attention', name: 'Elmo da Atenção', slot: 'head', rarity: 'rare', description: 'Protege o único recurso que não volta.', priceCoins: 460, artKey: 'helmet' },
  { id: 'eq-armor-practice', name: 'Armadura da Prática', slot: 'armor', rarity: 'epic', description: 'Marcas de uso são o brasão.', priceCoins: 820, artKey: 'armor' },
  { id: 'eq-mantle-winter', name: 'Manto de Inverno', slot: 'armor', rarity: 'uncommon', description: 'Leve no peso, quente de verdade.', priceCoins: 260, artKey: 'armor' },
  { id: 'eq-sword-clarity', name: 'Espada da Clareza', slot: 'weapon', rarity: 'rare', description: 'Corta uma ideia ruim antes que ela cresça.', priceCoins: 520, artKey: 'sword' },
  { id: 'eq-staff-silence', name: 'Cajado do Silêncio', slot: 'weapon', rarity: 'epic', description: 'Nem todo poder faz barulho.', priceCoins: 900, artKey: 'staff' },
  { id: 'eq-shield-patience', name: 'Escudo da Paciência', slot: 'shield', rarity: 'uncommon', description: 'A melhor defesa contra a pressa.', priceCoins: 240, artKey: 'shield' },
  { id: 'eq-ring-return', name: 'Anel do Retorno', slot: 'ring', rarity: 'rare', description: 'Para voltar quando o caminho se perde.', priceCoins: 410, artKey: 'ring' },
  { id: 'eq-amulet-curiosity', name: 'Amuleto da Curiosidade', slot: 'amulet', rarity: 'legendary', description: 'Pergunta antes de acreditar. Escuta antes de responder.', priceCoins: 1200, artKey: 'amulet' },
  { id: 'eq-compass-mind', name: 'Bússola Mental', slot: 'amulet', rarity: 'rare', description: 'Aponta para o que você ainda não entendeu.', priceCoins: 380, artKey: 'compass' },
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
