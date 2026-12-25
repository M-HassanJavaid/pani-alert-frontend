import { useRouteError } from 'react-router-dom';
import { CloudOff } from 'lucide-react';
import { useState } from 'react';
import { Button, EmptyState } from '@/components/ui/index.js';

export function ErrorPage() {
  const error = useRouteError();
  const [reference] = useState(
    () => error?.details?.reference ?? Date.now().toString(36).toUpperCase(),
  );
  return (
    <main className="mx-auto max-w-page p-6">
      <h1 className="text-center">Something went wrong</h1>
      <EmptyState
        icon={CloudOff}
        action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}
      >
        This page could not be shown. If it happens again, contact us with reference {reference}.
      </EmptyState>
    </main>
  );
}
