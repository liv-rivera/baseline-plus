import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { localDay } from '@/lib/dates';

// An app left open overnight moves on to the new day when it's looked at again.
const subscribe = (onChange: () => void) => {
  const subscription = AppState.addEventListener('change', onChange);
  const timer = setInterval(onChange, 60_000);
  return () => {
    subscription.remove();
    clearInterval(timer);
  };
};

/** Today's date on this phone, YYYY-MM-DD. */
export const useLocalDay = () => useSyncExternalStore(subscribe, () => localDay(), () => localDay());
