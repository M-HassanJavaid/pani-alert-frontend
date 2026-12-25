import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, request } from './api.js';

const POLL_MS = 10_000;
const RETRY_MS = 10_000;

/** Reads a Server-Sent Events response until it ends. `fetch` lets us send the access token. */
async function readEvents(response, onEvent) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop();
    for (const block of blocks) {
      const name = /^event: (.+)$/m.exec(block)?.[1];
      if (name) onEvent(name);
    }
  }
}

const pause = (ms, signal) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });

/** Keeps an event stream open while mounted. Returns whether it is connected right now. */
function useEvents(path, onEvent) {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!path) return undefined;
    const control = new AbortController();
    const { signal } = control;
    (async () => {
      while (!signal.aborted) {
        try {
          const response = await request(path, { signal });
          if (!response.headers.get('content-type')?.includes('event-stream')) throw new Error();
          setConnected(true);
          await readEvents(response, onEvent);
        } catch {
          if (!signal.aborted) setConnected(false);
          await pause(RETRY_MS, signal);
        }
      }
    })();
    return () => control.abort();
  }, [path, onEvent]);
  return connected;
}

/** One order, live: refreshed on every server event, or every 10 seconds without a stream. */
export function useLiveOrder(id) {
  const queryClient = useQueryClient();
  const [onEvent] = useState(() => () => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['messages'] });
  });
  const connected = useEvents(id && `/orders/${id}/events`, onEvent);
  return useQuery({
    queryKey: ['orders', id],
    queryFn: () => api.get(`/orders/${id}`),
    enabled: Boolean(id),
    refetchInterval: connected ? false : POLL_MS,
  });
}
