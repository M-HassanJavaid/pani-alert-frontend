import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.js';

export function useMe() {
  const signedIn = useAuth((s) => s.status === 'in');
  return useQuery({ queryKey: ['me'], queryFn: () => api.get('/me'), enabled: signedIn });
}

function watchConnection(notify) {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}
export const useOnline = () => useSyncExternalStore(watchConnection, () => navigator.onLine);

/** Names the browser tab after the page. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Paani Alert` : 'Paani Alert';
  }, [title]);
}

export function useDebounced(value, ms = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** Whole seconds left until `until` (an ISO time or null). */
export function useCountdown(until) {
  const left = () => (until ? Math.max(0, Math.ceil((new Date(until) - Date.now()) / 1000)) : 0);
  const [, tick] = useState(0);
  const seconds = left();
  useEffect(() => {
    if (!seconds) return undefined;
    const timer = setTimeout(() => tick((n) => n + 1), 1000);
    return () => clearTimeout(timer);
  });
  return seconds;
}
