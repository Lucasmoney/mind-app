import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * GitHub Releases auto-updater for MIND (Android arm64 APK).
 *
 * Checks `https://api.github.com/repos/<owner>/<repo>/releases/latest` for a
 * newer version than the installed app, downloads the APK with live progress,
 * and opens Android's native Package Installer (or falls back to the direct
 * browser download URL if native intent launcher is unavailable).
 */

export interface AppReleaseInfo {
  tagName: string;
  cleanVersion: string;
  title: string;
  notes: string;
  apkUrl: string;
  apkName: string;
  htmlUrl: string;
  publishedAt?: string;
}

export interface UpdateCheckResult {
  status: 'up_to_date' | 'update_available' | 'error';
  currentVersion: string;
  repo: string;
  release?: AppReleaseInfo;
  message?: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as { githubRepo?: string };

export const GITHUB_REPO = (process.env.EXPO_PUBLIC_GITHUB_REPO ?? extra.githubRepo ?? 'Lucasmoney/mind-app').trim();
export const CURRENT_APP_VERSION = (Constants.expoConfig?.version ?? '0.2.0').trim();

/** Compare semantic versions (supports v0.2.0, 0.2.0.12, etc.). */
export function isNewerVersion(remoteVersion: string, localVersion: string): boolean {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^[vV]/, '')
      .split('-')[0]!
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });
  const r = parse(remoteVersion);
  const l = parse(localVersion);
  const maxLen = Math.max(r.length, l.length);
  for (let i = 0; i < maxLen; i += 1) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

interface GithubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: { name?: string; browser_download_url?: string }[];
}

export async function checkLatestRelease(
  repo: string = GITHUB_REPO,
  currentVersion: string = CURRENT_APP_VERSION,
  fetchImpl: typeof fetch = fetch,
): Promise<UpdateCheckResult> {
  try {
    const response = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `MIND-App/${currentVersion}`,
      },
    });
    if (response.status === 404) {
      return {
        status: 'up_to_date',
        currentVersion,
        repo,
        message: 'Nenhuma release publicada ainda neste repositório.',
      };
    }
    if (!response.ok) {
      return {
        status: 'error',
        currentVersion,
        repo,
        message: `GitHub respondeu ${response.status}.`,
      };
    }
    const json = (await response.json()) as GithubReleasePayload;
    const tagName = (json.tag_name ?? '').trim();
    const cleanVersion = tagName.replace(/^[vV]/, '');
    if (!cleanVersion || !isNewerVersion(cleanVersion, currentVersion)) {
      return {
        status: 'up_to_date',
        currentVersion,
        repo,
        message: `Você já está na versão mais recente (v${currentVersion}).`,
      };
    }

    const apkAsset = (json.assets ?? []).find(
      (asset) => typeof asset.name === 'string' && asset.name.toLowerCase().endsWith('.apk') && asset.browser_download_url,
    );
    if (!apkAsset?.browser_download_url) {
      return {
        status: 'up_to_date',
        currentVersion,
        repo,
        message: `Release ${tagName} encontrada, mas sem APK anexado ainda.`,
      };
    }

    return {
      status: 'update_available',
      currentVersion,
      repo,
      release: {
        tagName,
        cleanVersion,
        title: json.name?.trim() || `MIND ${tagName}`,
        notes: json.body?.trim() || 'Nova versão disponível no GitHub.',
        apkUrl: apkAsset.browser_download_url,
        apkName: apkAsset.name ?? `MIND-${cleanVersion}.apk`,
        htmlUrl: json.html_url ?? `https://github.com/${repo}/releases`,
        publishedAt: json.published_at,
      },
    };
  } catch (error) {
    return {
      status: 'error',
      currentVersion,
      repo,
      message: error instanceof Error ? error.message : 'Sem conexão para checar atualizações.',
    };
  }
}

export async function downloadAndInstallApk(
  release: AppReleaseInfo,
  onProgress?: (fraction: number) => void,
): Promise<{ ok: boolean; message: string }> {
  if (Platform.OS !== 'android') {
    await Linking.openURL(release.htmlUrl);
    return { ok: true, message: 'Página da release aberta no navegador.' };
  }

  try {
    const fsAny = FileSystem as unknown as {
      cacheDirectory?: string | null;
      createDownloadResumable?: (
        uri: string,
        fileUri: string,
        options: Record<string, unknown>,
        callback?: (data: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void,
      ) => { downloadAsync: () => Promise<{ uri: string } | undefined> };
      getContentUriAsync?: (fileUri: string) => Promise<string>;
    };

    const cacheDir = fsAny.cacheDirectory;
    if (cacheDir && fsAny.createDownloadResumable && fsAny.getContentUriAsync) {
      const targetUri = `${cacheDir}mind-update-${release.cleanVersion}.apk`;
      const resumable = fsAny.createDownloadResumable(
        release.apkUrl,
        targetUri,
        { headers: { 'User-Agent': `MIND-App/${CURRENT_APP_VERSION}` } },
        (progress) => {
          if (progress.totalBytesExpectedToWrite > 0 && onProgress) {
            onProgress(Math.min(1, progress.totalBytesWritten / progress.totalBytesExpectedToWrite));
          }
        },
      );
      const downloaded = await resumable.downloadAsync();
      if (downloaded?.uri) {
        onProgress?.(1);
        const contentUri = await fsAny.getContentUriAsync(downloaded.uri);
        try {
          const IntentLauncher = await import('expo-intent-launcher');
          await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
            data: contentUri,
            flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
            type: 'application/vnd.android.package-archive',
          });
          return { ok: true, message: 'Instalador do Android aberto. Confirme para atualizar.' };
        } catch {
          // Fallback: open direct APK download URL in Android browser/installer.
          await Linking.openURL(release.apkUrl);
          return { ok: true, message: 'Download iniciado pelo navegador do Android.' };
        }
      }
    }
  } catch {
    // Fallback to direct APK URL if local download fails.
  }

  await Linking.openURL(release.apkUrl);
  return { ok: true, message: 'Download do APK aberto no navegador.' };
}
