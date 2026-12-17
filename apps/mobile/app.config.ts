import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic config on purpose.
 *
 * OTA updates need an EAS project id and URL, which are environment-specific.
 * When EAS_PROJECT_ID is absent (local development, CI without Expo), updates
 * are disabled instead of pointing at a broken URL. Secrets never live here:
 * EXPO_TOKEN is only used by the EAS CLI in CI.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId = process.env.EAS_PROJECT_ID?.trim();
  const channel = process.env.EAS_UPDATE_CHANNEL?.trim() || 'production';
  return {
    ...config,
    name: config.name ?? 'MIND',
    slug: config.slug ?? 'mind',
    runtimeVersion: { policy: 'appVersion' },
    updates: projectId
      ? {
          url: `https://u.expo.dev/${projectId}`,
          enabled: true,
          checkAutomatically: 'ON_LOAD',
          fallbackToCacheTimeout: 0,
          // Local Gradle builds do not receive the channel from EAS Build,
          // so it is explicit here. Keep it equal to the channel used by
          // `eas update --channel`.
          requestHeaders: { 'expo-channel-name': channel },
        }
      : { enabled: false },
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { projectId } } : {}),
    },
  };
};
