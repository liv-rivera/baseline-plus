import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAndroidManifest, type ConfigPlugin } from 'expo/config-plugins';

/** Android refuses plain http unless the app says otherwise, and a server on your own computer has no https. */
const withPlainHttp: ConfigPlugin = (config) =>
  withAndroidManifest(config, (android) => {
    const [application] = android.modResults.manifest.application ?? [];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return android;
  });

// Everything lives in app.json. This adds what changes from build to build:
// - Apple Health access when BASELINE_HEALTH=1 (`npm run ios:health`). It's separate because Apple
//   may refuse the HealthKit entitlement for a free account, and that would stop the whole app from building.
// - Android's version code from BASELINE_BUILD. A phone only installs an update with a higher one.
// - Plain http, only for a build that talks to a local server.
export default ({ config }: ConfigContext): ExpoConfig => {
  const health = process.env.BASELINE_HEALTH === '1';
  const build = Number(process.env.BASELINE_BUILD) || 1;
  const app: ExpoConfig = {
    ...(config as ExpoConfig),
    ios: {
      ...config.ios,
      entitlements: health ? { 'com.apple.developer.healthkit': true } : {},
    },
    android: { ...config.android, versionCode: build },
  };
  return process.env.EXPO_PUBLIC_API_URL?.startsWith('http://') ? withPlainHttp(app) : app;
};
