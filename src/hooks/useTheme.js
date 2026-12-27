import { useSyncExternalStore } from 'react';
import { getTheme, setTheme, subscribe } from '../lib/theme.js';

/** The current theme ("light" or "dark") and a setter that also remembers the choice. */
export default function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme);
  return [theme, setTheme];
}
