import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Toaster } from '@/components/ui/index.js';
import { refresh } from '@/lib/api.js';
import { setSignedOut, useAuth } from '@/lib/auth.js';

const createClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        // The API said no: asking again will not help. Only retry connection trouble.
        retry: (count, error) => error.code === 'NETWORK' && count < 2,
      },
    },
  });

export function Providers({ children, client: given }) {
  const [client] = useState(() => given ?? createClient());

  useEffect(() => {
    if (useAuth.getState().status !== 'unknown') return;
    refresh()
      .catch(() => false)
      .then(() => useAuth.getState().status === 'unknown' && setSignedOut());
  }, []);

  // Nobody should see the last person's data after signing out.
  useEffect(
    () =>
      useAuth.subscribe((state, before) => {
        if (state.status === 'out' && before.status === 'in') client.removeQueries();
      }),
    [client],
  );

  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
