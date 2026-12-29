import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider, usePathname, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { Colors } from '@/constants/theme';
import { HealthProvider } from '@/features/health/health-provider';
import { Opening, OpeningProvider } from '@/features/opening/opening';
import { clearReminders } from '@/features/reminder/phone';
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

/** A bar with only a back button. The screen has its own title. */
const backBar = {
  headerShown: true,
  title: '',
  headerBackButtonDisplayMode: 'minimal',
  headerShadowVisible: false,
  headerTintColor: Colors.ink,
  headerStyle: { backgroundColor: Colors.bg },
} as const;

/** The screens in settings/. Each has to be named here, so that only someone logged in can open it. */
const SETTINGS_SCREENS = [
  'account',
  'password',
  'about-you',
  'coach-notes',
  'check-in',
  'connections',
  'data',
  'delete-data',
  'plan',
];

/** The event planner's screens, in events/. */
const EVENT_SCREENS = ['index', '[id]', 'edit'];

/** The weekly plan's screens, in week/. */
const WEEK_SCREENS = ['index', 'workout', 'rough'];

export default function RootLayout() {
  const { data: session, isPending, error } = authClient.useSession();
  const [fontsLoaded, fontError] = useFonts({ InstrumentSerif_400Regular });
  // The opening screen stays up until we know who's signed in, so the log-in screen never
  // flashes by. Only the first answer counts: later checks must not blank the screen.
  const known = (session !== null || !isPending) && (fontsLoaded || fontError !== null);
  const [ready, setReady] = useState(known);
  if (known && !ready) setReady(true);

  // The session ran out while the app was closed. Logging in brings the reminder back.
  const loggedOut = session === null && !isPending && !error;
  useEffect(() => {
    if (loggedOut) clearReminders().catch(() => {});
  }, [loggedOut]);

  const onToday = usePathname() === '/' && session !== null;

  return (
    <ThemeProvider value={theme}>
      <OpeningProvider>
        {ready ? (
          <HealthProvider userId={session?.user.id ?? null}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Protected guard={session !== null}>
                <Stack.Screen name="(tabs)" options={{ title: 'Today' }} />
                <Stack.Screen
                  name="details/[metric]"
                  options={{
                    ...backBar,
                    // iOS 26 goes back on a swipe anywhere, which would fight with dragging across the chart.
                    fullScreenGestureEnabled: false,
                  }}
                />
                <Stack.Screen name="delete-account" options={backBar} />
                <Stack.Screen name="check-in-questions" options={backBar} />
                {EVENT_SCREENS.map((name) => (
                  <Stack.Screen key={name} name={`events/${name}`} options={backBar} />
                ))}
                {WEEK_SCREENS.map((name) => (
                  <Stack.Screen key={name} name={`week/${name}`} options={backBar} />
                ))}
                <Stack.Screen name="workout-swaps" options={backBar} />
                <Stack.Screen name="set-up" options={backBar} />
                {SETTINGS_SCREENS.map((name) => (
                  <Stack.Screen key={name} name={`settings/${name}`} options={backBar} />
                ))}
              </Stack.Protected>
              <Stack.Protected guard={session === null}>
                <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
                <Stack.Screen name="sign-up" options={backBar} />
                <Stack.Screen name="forgot-password" options={backBar} />
              </Stack.Protected>
            </Stack>
          </HealthProvider>
        ) : null}
        <Opening ready={ready} toCard={onToday} />
      </OpeningProvider>
    </ThemeProvider>
  );
}
