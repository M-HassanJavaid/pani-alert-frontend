import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, ButtonLink, ErrorBanner } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { formatDate, formatTime } from '@/shared/index.js';

/** One email, with the same buttons it had in the inbox. */
function Message({ message }) {
  const queryClient = useQueryClient();
  const act = useMutation({
    mutationFn: (action) => api.post(`/messages/${message.id}/act`, { action }),
    onSuccess: () => {
      toast('Order placed');
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-body font-semibold">{message.subject}</h3>
        <p className="text-small text-slate-500">
          {formatDate(message.at)}, {formatTime(message.at)}
        </p>
      </div>
      <p className="mt-1 break-words whitespace-pre-line text-slate-700">{message.body}</p>
      {message.buttons.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {message.buttons.map((b) =>
            b.action ? (
              <Button
                key={b.label}
                small
                online
                busy={act.isPending}
                onClick={() => act.mutate(b.action)}
              >
                {b.label}
              </Button>
            ) : (
              <ButtonLink key={b.label} small variant="secondary" to={b.path}>
                {b.label}
              </ButtonLink>
            ),
          )}
        </div>
      )}
      {act.isError && (
        <div className="mt-3">
          <ErrorBanner error={act.error} />
        </div>
      )}
    </li>
  );
}

/** Emails we sent, newest first. */
export const MessageList = ({ label, messages }) => (
  <ul aria-label={label} className="divide-y divide-line">
    {messages.map((m) => (
      <Message key={m.id} message={m} />
    ))}
  </ul>
);
