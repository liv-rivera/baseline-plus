import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { API_URL } from '@/lib/config';

/**
 * Signs in to the same accounts as the website. The session cookie lives in the
 * iOS Keychain and goes along with every request (see docs/mobile-app.md).
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({ scheme: 'baselineplus', storagePrefix: 'baselineplus', storage: SecureStore }),
  ],
});
