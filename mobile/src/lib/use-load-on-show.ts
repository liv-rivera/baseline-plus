import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Appearing and being focused happen together on a normal start, and one load covers both. */
const SAME_MOMENT_MS = 1000;

/**
 * Runs `load` when the screen first appears, each time its tab is opened, and when the app
 * comes back to the front.
 *
 * useFocusEffect can't do the first one alone. Right after logging in, Expo Router shows the
 * tabs but doesn't tell the first one that it's focused, so it would wait for ever.
 */
export function useLoadOnShow(load: () => unknown) {
  const last = useRef<{ load: () => unknown; at: number } | null>(null);

  const run = useCallback(() => {
    last.current = { load, at: Date.now() };
    void load();
  }, [load]);

  useEffect(run, [run]);

  useFocusEffect(
    useCallback(() => {
      const justRan =
        last.current?.load === load && Date.now() - last.current.at < SAME_MOMENT_MS;
      if (!justRan) run();
    }, [load, run])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, [run]);
}
