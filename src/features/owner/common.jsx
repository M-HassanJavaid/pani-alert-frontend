import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, Dialog, ErrorBanner, OptionRows, Tag } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { formatDate, formatTime } from '@/shared/index.js';

/** Everything the owner sees sits under one key, so any change can refresh it all. */
export const useOwnerQuery = (path, options) =>
  useQuery({ queryKey: ['owner', path], queryFn: () => api.get(`/owner${path}`), ...options });

export function useOwnerMutation(mutationFn, options = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    ...options,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['owner'] });
      return options.onSuccess?.(...args);
    },
  });
}

/** Asks for one of a few reasons before something is declined, skipped or stopped. */
export function ReasonDialog({ title, description, reasons, action, path, done, onDone, onClose }) {
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const send = useOwnerMutation(() => api.post(path, { reason }), {
    onSuccess: (result) => {
      toast(done);
      onClose();
      onDone?.(result);
    },
  });
  return (
    <Dialog open onClose={onClose} title={title} description={description}>
      <div className="grid gap-4">
        <OptionRows
          label="Reason"
          options={reasons.map((r) => ({ value: r, label: r }))}
          value={reason}
          onChange={setReason}
          error={missing && !reason ? 'Choose a reason.' : undefined}
        />
        {send.isError && <ErrorBanner error={send.error} />}
        <Button
          variant="destructive"
          online
          busy={send.isPending}
          onClick={() => (reason ? send.mutate() : setMissing(true))}
        >
          {action}
        </Button>
      </div>
    </Dialog>
  );
}

const REMINDER = {
  not_sent: ['neutral', 'Not sent'],
  reminded: ['info', 'Reminder sent'],
  ordered: ['success', 'Ordered'],
  opted_out: ['warning', 'Opted out'],
};
export function ReminderTag({ status }) {
  const [variant, label] = REMINDER[status];
  return <Tag variant={variant}>{label}</Tag>;
}

export const RoughTag = () => <Tag>Rough estimate</Tag>;

export const describeCycle = (days) =>
  days == null ? 'Not known yet' : `Every ${Math.round(days)} days`;

/** The cycle, marked when it rests on too few deliveries. */
export const Cycle = ({ row }) => (
  <span className="flex flex-wrap items-center gap-2">
    {describeCycle(row.cycleDays)}
    {row.rough && <RoughTag />}
  </span>
);

export const waiting = (until) => `Waiting until ${formatDate(until)}, ${formatTime(until)}`;

/** Sends refill reminders and says what happened, including homes that were left out. */
export const useSendReminders = (onSent) =>
  useOwnerMutation((homeIds) => api.post('/owner/reminders/send', { homeIds }), {
    onSuccess: ({ sent, queuedUntil, results }) => {
      const missed = results.filter((r) => !r.sent);
      if (!sent) toast(missed[0].message);
      else if (missed.length) toast(`${sent} sent, ${missed.length} left out`);
      else if (queuedUntil) toast(waiting(queuedUntil));
      else toast(sent === 1 ? 'Reminder sent' : `${sent} reminders sent`);
      onSent?.();
    },
  });
