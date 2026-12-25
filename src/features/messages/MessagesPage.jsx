import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { PageHeader } from '@/app/Layout.jsx';
import { Card, EmptyState, Loaded } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { useMe } from '@/lib/hooks.js';
import { MessageList } from './MessageList.jsx';

export const useMessages = () =>
  useQuery({
    queryKey: ['messages'],
    queryFn: () => api.get('/messages'),
    refetchInterval: 10_000,
  });

export function MessagesPage() {
  const { data: me } = useMe();
  const messages = useMessages();
  return (
    <>
      <PageHeader title="Messages" detail={`Emails we sent to ${me.email}`} />
      <Loaded query={messages}>
        {(list) => (
          <Card>
            {list.length ? (
              <MessageList label="Emails from Paani Alert" messages={list} />
            ) : (
              <EmptyState icon={Mail}>Emails we send you will appear here.</EmptyState>
            )}
          </Card>
        )}
      </Loaded>
    </>
  );
}
