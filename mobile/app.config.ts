import type { ConfigContext, ExpoConfig } from 'expo/config';

// Everything lives in app.json. This adds Apple Health access when BASELINE_HEALTH=1
// (`npm run ios:health`). It's separate because Apple may refuse the HealthKit entitlement
// for a free account, and that would stop the whole app from building.
export default ({ config }: ConfigContext): ExpoConfig => {
  const health = process.env.BASELINE_HEALTH === '1';
  return {
    ...(config as ExpoConfig),
    ios: {
      ...config.ios,
      entitlements: health ? { 'com.apple.developer.healthkit': true } : {},
    },
  };
};
