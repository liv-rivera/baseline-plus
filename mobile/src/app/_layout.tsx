import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider, usePathname, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';

import { Colors } from '@/constants/theme';
import { Opening, OpeningProvider } from '@/features/opening/opening';
import { authClient } from '@/lib/auth';

SplashScreen.preventAutoHideAsync();

const theme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.accent,
    background: Colors.bg,
    card: Colors.surface,
    text: Colors.ink,
    border: Colors.line,
  },
};

/** A screen opened from a tab, with only a back button in its bar. */
const underBar = {
  headerShown: true,
  title: '',
  headerBackButtonDisplayMode: 'minimal',
  headerShadowVisible: false,
  headerTintColor: Colors.ink,
  headerStyle: { backgroundColor: Colors.bg },
} as const;

export default function RootLayout() {
  const { data: session, isPending } = authClient.useSession();
  const [fontsLoaded, fontError] = useFonts({ InstrumentSerif_400Regular });
  // The opening screen stays up until we know who's signed in, so the log-in screen never
  // flashes by. Only the first answer counts: later checks must not blank the screen.
  const known = (session !== null || !isPending) && (fontsLoaded || fontError !== null);
  const [ready, setReady] = useState(known);
  if (known && !ready) setReady(true);

  const onToday = usePathname() === '/' && session !== null;

  return (
    <ThemeProvider value={theme}>
      <OpeningProvider>
        {ready ? (
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={session !== null}>
              <Stack.Screen name="(tabs)" options={{ title: 'Today' }} />
              <Stack.Screen
                name="details/[metric]"
                options={{
                  // iOS 26 goes back on a swipe anywhere, which would fight with dragging across the chart.
                  fullScreenGestureEnabled: false,
                  ...underBar,
                }}
              />
              <Stack.Screen name="check-in-questions" options={underBar} />
            </Stack.Protected>
            <Stack.Protected guard={session === null}>
              <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
            </Stack.Protected>
          </Stack>
        ) : null}
        <Opening ready={ready} toCard={onToday} />
      </OpeningProvider>
    </ThemeProvider>
  );
}
