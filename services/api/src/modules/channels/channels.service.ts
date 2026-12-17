import type { YoutubeProvider } from '../../providers/youtube.js';
import { notFound, upstreamError } from '../../lib/errors.js';
import { YoutubeApiError } from '../../providers/youtube.js';
import { toCoreChannel, type ChannelRepository } from './channels.repository.js';

export interface ChannelServiceDeps {
  repository: ChannelRepository;
  youtube: YoutubeProvider;
}

export function createChannelService(deps: ChannelServiceDeps) {
  const { repository, youtube } = deps;

  async function getById(id: string) {
    const local = await repository.findById(id);
    if (local) return toCoreChannel(local);
    if (!youtube.isConfigured()) throw notFound('Canal');
    try {
      const [meta] = await youtube.getChannels([id]);
      if (!meta) throw notFound('Canal');
      const row = await repository.upsertFromYoutube(meta);
      return toCoreChannel(row);
    } catch (error) {
      if (error instanceof YoutubeApiError) {
        throw upstreamError(`YouTube Data API: ${error.message}`, { reason: error.reason ?? null });
      }
      throw error;
    }
  }

  async function search(q: string, limit: number) {
    if (youtube.isConfigured()) {
      try {
        const metas = await youtube.searchChannels(q, limit);
        const rows = [];
        for (const meta of metas) rows.push(await repository.upsertFromYoutube(meta));
        return { items: rows.map(toCoreChannel), source: 'youtube' as const, setupRequired: null };
      } catch (error) {
        if (error instanceof YoutubeApiError) {
          throw upstreamError(`YouTube Data API: ${error.message}`, { reason: error.reason ?? null });
        }
        throw error;
      }
    }
    const rows = await repository.searchByName(q, limit);
    return {
      items: rows.map(toCoreChannel),
      source: 'catalog' as const,
      setupRequired: {
        integration: 'youtube',
        envVar: 'YOUTUBE_API_KEY',
        hint: 'Defina YOUTUBE_API_KEY no servidor para buscar canais reais do YouTube.',
      },
    };
  }

  return { getById, search };
}

export type ChannelService = ReturnType<typeof createChannelService>;
