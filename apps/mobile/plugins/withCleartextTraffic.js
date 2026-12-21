const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Allows connecting a release APK to a local LAN MIND backend over HTTP
 * (e.g. http://192.168.x.x:3001) without Android 9+ blocking cleartext traffic.
 */
module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (app && app.$) {
      app.$['android:usesCleartextTraffic'] = 'true';
    }
    return modConfig;
  });
};
