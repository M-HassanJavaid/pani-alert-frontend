import { Mail, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  ChipGroup,
  EmptyState,
  ErrorBanner,
  Loaded,
  Table,
} from '@/components/ui/index.js';
import { MessageList } from '@/features/messages/MessageList.jsx';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { FORECAST_THRESHOLDS, formatDate, formatTime } from '@/shared/index.js';
import { Chance, HomeLink } from './DuePage.jsx';
import { SettingToggle } from './SettingsPage.jsx';
import { ReminderTag, useOwnerMutation, useOwnerQuery, useSendReminders } from './common.jsx';

const levels = FORECAST_THRESHOLDS.map((t) => ({ value: t, label: `${t}% or more` }));

function ForecastSettings({ data }) {
  const change = useOwnerMutation(
    (forecastThreshold) => api.patch('/owner/settings', { forecastThreshold }),
    { onError: (e) => toast(e.message) },
  );
  return (
    <Card title="Evening forecast by email" className="grid gap-4">
      <SettingToggle
        name="forecastEmail"
        value={data.emailEnabled}
        label="Email me the forecast"
        detail="Every evening at 7 pm, with the homes most likely to order."
      />
      <ChipGroup
        label="Tell me about homes with a chance of"
        options={levels}
        value={change.isPending ? change.variables : data.threshold}
        onChange={change.mutate}
      />
    </Card>
  );
}

function Remind({ row }) {
  const send = useSendReminders();
  if (row.reminder !== 'not_sent') return <ReminderTag status={row.reminder} />;
  return (
    <Button small online busy={send.isPending} onClick={() => send.mutate([row.homeId])}>
      Remind
    </Button>
  );
}

const columns = [
  { key: 'home', label: 'Home', render: (r) => <HomeLink row={r} /> },
  { key: 'probability', label: 'Chance', render: (r) => <Chance row={r} /> },
  { key: 'reason', label: 'Why' },
  { key: 'reminder', label: 'Reminder', render: (r) => <Remind row={r} /> },
];

function MyEmails() {
  const messages = useOwnerQuery('/messages', { refetchInterval: 15_000 });
  const run = useOwnerMutation(() => api.post('/owner/forecast/run'), {
    onSuccess: ({ emailQueued, sendAfter }) => {
      if (!emailQueued) return toast('No home reaches your alert level right now.');
      return toast(
        new Date(sendAfter) > new Date(Date.now() + 60_000)
          ? `We will email it ${formatDate(sendAfter)}, ${formatTime(sendAfter)}`
          : 'The forecast is on its way to your email',
      );
    },
  });
  return (
    <Card
      title="Emails to you"
      action={
        <Button small variant="secondary" online busy={run.isPending} onClick={() => run.mutate()}>
          Send tonight&apos;s forecast now
        </Button>
      }
    >
      {run.isError && <ErrorBanner error={run.error} />}
      <Loaded query={messages}>
        {(list) =>
          list.length ? (
            <div
              className="max-h-[32rem] overflow-y-auto"
              tabIndex={0}
              role="group"
              aria-label="Emails"
            >
              <MessageList label="Emails to you" messages={list} />
            </div>
          ) : (
            <EmptyState icon={Mail}>New requests and forecasts will appear here.</EmptyState>
          )
        }
      </Loaded>
    </Card>
  );
}

export function AlertsPage() {
  const forecast = useOwnerQuery('/forecast');
  return (
    <>
      <PageHeader title="Alerts and forecast" />
      <Loaded query={forecast}>
        {(data) => (
          <div className="grid gap-4">
            <ForecastSettings data={data} />
            <Card title="Likely to order in the next 24 hours">
              {data.items.length ? (
                <Table
                  caption="Homes likely to order"
                  columns={columns}
                  rows={data.items}
                  rowKey={(r) => r.homeId}
                />
              ) : (
                <EmptyState icon={TrendingUp}>
                  No home reaches your alert level right now.
                </EmptyState>
              )}
              <p className="mt-3 text-small text-slate-700">
                The chance is an estimate from past orders, not a promise. Homes with fewer than
                three deliveries are marked as a rough estimate.
              </p>
            </Card>
            <MyEmails />
          </div>
        )}
      </Loaded>
    </>
  );
}
