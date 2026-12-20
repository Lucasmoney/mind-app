import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '0.2.0', extra: { githubRepo: 'Lucasmoney/mind-app' } } },
}));
vi.mock('expo-file-system', () => ({}));
vi.mock('expo-linking', () => ({ openURL: vi.fn() }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import { checkLatestRelease, isNewerVersion } from '@/services/githubUpdater';

describe('githubUpdater', () => {
  it('compares semantic versions accurately', () => {
    expect(isNewerVersion('v0.2.1', '0.2.0')).toBe(true);
    expect(isNewerVersion('v0.2.0.5', '0.2.0')).toBe(true);
    expect(isNewerVersion('v0.2.0', '0.2.0')).toBe(false);
    expect(isNewerVersion('v0.1.9', '0.2.0')).toBe(false);
  });

  it('detects newer GitHub release with APK asset', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        tag_name: 'v0.2.1',
        name: 'MIND v0.2.1',
        body: 'YouTube real + melhorias',
        html_url: 'https://github.com/Lucasmoney/mind-app/releases/tag/v0.2.1',
        assets: [
          {
            name: 'MIND-v0.2.1-arm64.apk',
            browser_download_url: 'https://github.com/Lucasmoney/mind-app/releases/download/v0.2.1/MIND-v0.2.1-arm64.apk',
          },
        ],
      }),
    });

    const result = await checkLatestRelease('Lucasmoney/mind-app', '0.2.0', fetchMock as unknown as typeof fetch);
    expect(result.status).toBe('update_available');
    expect(result.release?.cleanVersion).toBe('0.2.1');
    expect(result.release?.apkUrl).toContain('MIND-v0.2.1-arm64.apk');
  });

  it('returns up_to_date cleanly on 404 (no releases yet)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    const result = await checkLatestRelease('Lucasmoney/mind-app', '0.2.0', fetchMock as unknown as typeof fetch);
    expect(result.status).toBe('up_to_date');
  });
});
