/**
 * Demo seed.
 *
 * Everything here is clearly demo data: videos are `isDemo: true` with no
 * YouTube id, channels are fictional, and the demo account's password is
 * documented only in services/api/README.md.
 */
import { generateDailyMissions, generateWeeklyMissions } from '@mind/core';
import { createPrismaClient } from '../src/prisma.js';
import { hashPassword } from '../src/lib/password.js';
import { dailyPeriodKey, weeklyPeriodKey } from '../src/lib/time.js';

const DEMO_EMAIL = 'demo@mind.app';
const DEMO_PASSWORD = 'MindDemo123!';

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile('.env');
    } catch {
      // Fall through: createPrismaClient will fail with a clear error.
    }
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL não definida. Copie .env.example para .env.');

  const prisma = createPrismaClient(connectionString);

  try {
    /* Catalog ------------------------------------------------------------- */
    const channels = [
      { id: 'demo-channel-mind', name: 'MIND Demo', handle: '@minddemo', description: 'Canal fictício usado no modo demonstração.', avatarSeed: 'mind-demo' },
      { id: 'demo-channel-filosofia', name: 'Filosofia Aberta', handle: '@filosofiaaberta', description: 'Discussões de filosofia em linguagem acessível.', avatarSeed: 'filosofia' },
      { id: 'demo-channel-ciencia', name: 'Ciência em Foco', handle: '@cienciaemfoco', description: 'Método científico explicado com exemplos.', avatarSeed: 'ciencia' },
      { id: 'demo-channel-tech', name: 'Tech Devagar', handle: '@techdevagar', description: 'Tecnologia sem hype.', avatarSeed: 'tech' },
    ];
    for (const channel of channels) {
      await prisma.channel.upsert({ where: { id: channel.id }, create: channel, update: channel });
    }

    const demoVideos = [
      { id: 'demo-video-estoicismo', title: 'Estoicismo: o que está sob seu controle', channelId: 'demo-channel-filosofia', channelName: 'Filosofia Aberta', durationSeconds: 1080, categoryIds: ['philosophy'], kind: 'educational' as const },
      { id: 'demo-video-etica', title: 'Ética sem respostas fáceis', channelId: 'demo-channel-filosofia', channelName: 'Filosofia Aberta', durationSeconds: 1500, categoryIds: ['philosophy'], kind: 'analysis' as const },
      { id: 'demo-video-metodo', title: 'Como o método científico corrige erros', channelId: 'demo-channel-ciencia', channelName: 'Ciência em Foco', durationSeconds: 1320, categoryIds: ['science'], kind: 'educational' as const },
      { id: 'demo-video-estatistica', title: 'Correlação não é causalidade', channelId: 'demo-channel-ciencia', channelName: 'Ciência em Foco', durationSeconds: 900, categoryIds: ['science'], kind: 'class' as const },
      { id: 'demo-video-cerebro', title: 'Atenção e memória: como o cérebro economiza energia', channelId: 'demo-channel-ciencia', channelName: 'Ciência em Foco', durationSeconds: 1740, categoryIds: ['psychology'], kind: 'documentary' as const },
      { id: 'demo-video-ia', title: 'O que modelos de linguagem realmente fazem', channelId: 'demo-channel-tech', channelName: 'Tech Devagar', durationSeconds: 1260, categoryIds: ['technology'], kind: 'tutorial' as const },
      { id: 'demo-video-node', title: 'APIs com Node: decisões que envelhecem bem', channelId: 'demo-channel-tech', channelName: 'Tech Devagar', durationSeconds: 1440, categoryIds: ['technology'], kind: 'tutorial' as const },
      { id: 'demo-video-privacidade', title: 'Privacidade: quem tem acesso aos seus dados', channelId: 'demo-channel-tech', channelName: 'Tech Devagar', durationSeconds: 1020, categoryIds: ['technology'], kind: 'analysis' as const },
      { id: 'demo-video-escrita', title: 'Escrever para ser lido duas vezes', channelId: 'demo-channel-mind', channelName: 'MIND Demo', durationSeconds: 780, categoryIds: ['communication'], kind: 'educational' as const },
      { id: 'demo-video-narrativa', title: 'Narrativa: tensão, estrutura e transformação', channelId: 'demo-channel-mind', channelName: 'MIND Demo', durationSeconds: 960, categoryIds: ['creativity'], kind: 'class' as const },
      { id: 'demo-video-financas', title: 'Reserva de emergência sem culpa', channelId: 'demo-channel-mind', channelName: 'MIND Demo', durationSeconds: 840, categoryIds: ['finance'], kind: 'educational' as const },
      { id: 'demo-video-sono', title: 'Sono: a base silenciosa da atenção', channelId: 'demo-channel-mind', channelName: 'MIND Demo', durationSeconds: 1140, categoryIds: ['health'], kind: 'educational' as const },
    ];
    for (const [index, video] of demoVideos.entries()) {
      const row = {
        ...video,
        youtubeId: null,
        description: 'Conteúdo de demonstração do MIND. Não é um vídeo real do YouTube.',
        publishedAt: new Date(Date.UTC(2026, 10, 3 + index)),
        isShort: false,
        isKids: false,
        clickbaitScore: 0.05,
        language: 'pt',
        isDemo: true,
      };
      await prisma.video.upsert({ where: { id: video.id }, create: row, update: row });
    }

    /* Shop items ----------------------------------------------------------- */
    const equipment = [
      { id: 'equip-head-focus', name: 'Capuz do Foco', slot: 'head' as const, rarity: 'common' as const, description: 'Ajuda a manter uma tarefa por vez.', priceCoins: 40, artKey: 'head_focus' },
      { id: 'equip-armor-discipline', name: 'Armadura da Disciplina', slot: 'armor' as const, rarity: 'uncommon' as const, description: 'Constância vale mais que intensidade.', priceCoins: 90, artKey: 'armor_discipline' },
      { id: 'equip-weapon-curiosity', name: 'Lança da Curiosidade', slot: 'weapon' as const, rarity: 'rare' as const, description: 'Perguntas boas antes de respostas rápidas.', priceCoins: 150, artKey: 'weapon_curiosity' },
      { id: 'equip-ring-memory', name: 'Anel da Memória', slot: 'ring' as const, rarity: 'uncommon' as const, description: 'Revisar é lembrar.', priceCoins: 70, artKey: 'ring_memory' },
      { id: 'equip-cape-focus', name: 'Manto da Concentração', slot: 'cape' as const, rarity: 'rare' as const, description: 'Menos abas, mais profundidade.', priceCoins: 120, artKey: 'cape_focus' },
      { id: 'equip-shield-skepticism', name: 'Escudo do Ceticismo', slot: 'shield' as const, rarity: 'epic' as const, description: 'Protege contra conclusões apressadas.', priceCoins: 220, artKey: 'shield_skepticism' },
    ];
    for (const item of equipment) {
      await prisma.equipment.upsert({ where: { id: item.id }, create: item, update: item });
    }

    const pets = [
      { id: 'pet-coruja', name: 'Coruja', species: 'Bubo', rarity: 'common' as const, description: 'Observa antes de opinar.', priceCoins: 60, artKey: 'pet_owl', evolvesTo: 'pet-coruja-sabia' },
      { id: 'pet-raposa', name: 'Raposa', species: 'Vulpes', rarity: 'uncommon' as const, description: 'Curiosa, mas não ingênua.', priceCoins: 100, artKey: 'pet_fox' },
      { id: 'pet-tartaruga', name: 'Tartaruga', species: 'Chelonia', rarity: 'rare' as const, description: 'Devagar e sempre.', priceCoins: 140, artKey: 'pet_turtle' },
    ];
    for (const pet of pets) {
      await prisma.pet.upsert({ where: { id: pet.id }, create: pet, update: pet });
    }

    /* Music (local/placeholder assets only, never YouTube Music) ------------ */
    const tracks = [
      { id: 'music-deriva', title: 'Deriva (demo)', artist: 'MIND Studio', album: 'Estudo', durationSeconds: 180, artworkSeed: 'deriva', audioUri: 'assets/music/demo-deriva.mp3', source: 'local' as const },
      { id: 'music-chuva', title: 'Chuva na janela (demo)', artist: 'MIND Studio', album: 'Estudo', durationSeconds: 210, artworkSeed: 'chuva', audioUri: 'assets/music/demo-chuva.mp3', source: 'local' as const },
      { id: 'music-madeira', title: 'Madeira e cordas (demo)', artist: 'MIND Studio', album: 'Estudo', durationSeconds: 240, artworkSeed: 'madeira', audioUri: 'assets/music/demo-madeira.mp3', source: 'local' as const },
    ];
    for (const track of tracks) {
      await prisma.musicTrack.upsert({ where: { id: track.id }, create: track, update: track });
    }

    /* Demo account --------------------------------------------------------- */
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const user = await prisma.user.upsert({
      where: { email: DEMO_EMAIL },
      create: {
        id: 'demo-user',
        email: DEMO_EMAIL,
        passwordHash,
        displayName: 'Pessoa Demo',
        profile: { create: { coins: 250, avatarSeed: 'demo-avatar' } },
        preferences: { create: { favoriteCategoryIds: ['philosophy', 'science'] } },
      },
      update: { passwordHash, displayName: 'Pessoa Demo' },
    });

    await prisma.note.upsert({
      where: { id: 'demo-note-1' },
      create: {
        id: 'demo-note-1',
        userId: user.id,
        videoId: 'demo-video-estoicismo',
        title: 'Dicotomia do controle',
        body: 'Só o que depende de mim merece energia: minhas escolhas, não o resto.',
        tags: ['estoicismo', 'foco'],
      },
      update: {},
    });

    await prisma.savedVideo.upsert({
      where: { userId_videoId_list: { userId: user.id, videoId: 'demo-video-metodo', list: 'favorites' } },
      create: { userId: user.id, videoId: 'demo-video-metodo', list: 'favorites' },
      update: {},
    });

    /* Today's missions for the demo account -------------------------------- */
    const now = new Date();
    const dailyKey = dailyPeriodKey(now);
    const weeklyKey = weeklyPeriodKey(now);
    const generated = [
      ...generateDailyMissions({ userId: user.id, periodKey: dailyKey, now: now.toISOString() }),
      ...generateWeeklyMissions({ userId: user.id, periodKey: weeklyKey, now: now.toISOString() }),
    ];
    for (const mission of generated) {
      await prisma.mission.upsert({
        where: { userId_key: { userId: user.id, key: mission.id } },
        create: {
          userId: user.id,
          key: mission.id,
          title: mission.title,
          description: mission.description,
          kind: mission.kind,
          metric: mission.metric,
          target: mission.target,
          xpReward: mission.xpReward,
          coinReward: mission.coinReward,
          periodKey: mission.kind === 'daily' ? dailyKey : weeklyKey,
          expiresAt: mission.expiresAt ? new Date(mission.expiresAt) : null,
        },
        update: {},
      });
    }

    console.log('Seed concluído.');
    console.log(`Conta demo: ${DEMO_EMAIL} (senha no README)`);
    console.log(`${demoVideos.length} vídeos demo, ${equipment.length} equipamentos, ${pets.length} mascotes, ${tracks.length} faixas, ${generated.length} missões.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
