import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));
vi.mock('expo-document-picker', () => ({ getDocumentAsync: vi.fn() }));
vi.mock('expo-file-system', () => ({ File: vi.fn() }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: () => null,
    setItemSync: () => undefined,
    removeItemSync: () => undefined,
    removeItem: async () => undefined,
  },
}));

import { extractYoutubeId } from '@/features/ai/useTranscript';

describe('extractYoutubeId', () => {
  it('extracts 11-char ID from explicit youtubeId or yt- prefixed videoId', () => {
    expect(extractYoutubeId('yt-dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('custom-id', 'abcDEF_12-9')).toBe('abcDEF_12-9');
    expect(extractYoutubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('returns null for demo or invalid video IDs', () => {
    expect(extractYoutubeId('video-1')).toBeNull();
    expect(extractYoutubeId('yt-short')).toBeNull();
    expect(extractYoutubeId('')).toBeNull();
  });
});
