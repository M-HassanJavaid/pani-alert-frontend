import { CalendarCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  ChipGroup,
  EmptyState,
  ErrorBanner,
  Loaded,
  ProbabilityBar,
  Table,
  Toggle,
} from '@/components/ui/index.js';
import { api, queryString } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { formatDate, formatGallons, formatShortDay, formatTime } from '@/shared/index.js';
import {
  ReminderTag,
  RoughTag,
  describeCycle,
  useOwnerMutation,
  useOwnerQuery,
  useSendReminders,
} from './common.jsx';

export const HomeLink = ({ row }) => (
  <Link
    to={`/o/customer/${row.homeId}`}
    className="inline-flex min-h-11 items-center font-medium text-tide-600 underline"
  >
    {row.home}
  </Link>
);

export const Chance = ({ row }) => (
  <span className="flex flex-wrap items-center gap-2">
    <ProbabilityBar percent={row.probability} />
    {row.rough && <RoughTag />}
  </span>
);

function AutoReminders({ on, nextAt }) {
  const change = useOwnerMutation((enabled) => api.patch('/owner/reminders/auto', { enabled }), {
    onError: (e) => toast(e.message),
  });
  return (
    <Toggle
      label="Automatic reminders"
      detail={
        on
          ? `Next send: ${formatDate(nextAt)}, ${formatTime(nextAt)}, to homes due the day after.`
          : 'Homes are reminded only when you send it yourself.'
      }
      checked={change.isPending ? change.variables : on}
      disabled={change.isPending}
      onChange={change.mutate}
    />
  );
}

function Homes({ homes }) {
  const [chosen, setChosen] = useState([]);
  const send = useSendReminders(() => setChosen([]));
  const available = homes.filter((h) => h.reminder === 'not_sent').map((h) => h.homeId);
  // Someone may have ordered or opted out since the box was ticked.
  const selected = chosen.filter((id) => available.includes(id));
  const all = available.length > 0 && selected.length === available.length;
  const columns = [
    {
      key: 'home',
      label: 'Home',
      render: (row) => (
        <span className="flex items-center gap-3">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-tide-600"
            aria-label={`Select ${row.home}`}
            disabled={!available.includes(row.homeId)}
            checked={selected.includes(row.homeId)}
            onChange={(e) =>
              setChosen(
                e.target.checked
                  ? [...selected, row.homeId]
                  : selected.filter((id) => id !== row.homeId),
              )
            }
          />
          <HomeLink row={row} />
        </span>
      ),
    },
    { key: 'area', label: 'Area', render: (r) => r.area.name },
    { key: 'cycleDays', label: 'Refills', render: (r) => describeCycle(r.cycleDays) },
    { key: 'usualGallons', label: 'Usual order', render: (r) => formatGallons(r.usualGallons) },
    { key: 'probability', label: 'Chance in 24 h', render: (r) => <Chance row={r} /> },
    { key: 'reminder', label: 'Reminder', render: (r) => <ReminderTag status={r.reminder} /> },
  ];
  return (
    <Card
      title="Homes due"
      action={
        available.length > 0 && (
          <Button small variant="quiet" onClick={() => setChosen(all ? [] : available)}>
            {all ? 'Clear selection' : 'Select all'}
          </Button>
        )
      }
    >
      {homes.length ? (
        <Table caption="Homes due soon" columns={columns} rows={homes} rowKey={(r) => r.homeId} />
      ) : (
        <EmptyState icon={CalendarCheck}>No home should run low on these days.</EmptyState>
      )}
      {send.isError && (
        <div className="mt-3">
          <ErrorBanner error={send.error} />
        </div>
      )}
      {available.length > 0 && (
        <Button
          className="mt-4"
          online
          busy={send.isPending}
          disabled={!selected.length}
          onClick={() => send.mutate(selected)}
        >
          {selected.length
            ? `Send reminders to ${selected.length} selected`
            : 'Select homes to remind'}
        </Button>
      )}
    </Card>
  );
}

export function DuePage() {
  const [filter, setFilter] = useState({ day: '', area: '' });
  const due = useOwnerQuery(`/due${queryString(filter)}`, { placeholderData: (old) => old });
  return (
    <>
      <PageHeader title="Due soon" detail="Homes that should run low in the next four days." />
      <Loaded query={due}>
        {(data) => (
          <div className="grid gap-4">
            <Card className="grid gap-4">
              <AutoReminders on={data.autoReminders} nextAt={data.nextAutoAt} />
              <ChipGroup
                label="Day"
                options={[
                  { value: '', label: 'All days' },
                  ...data.days.map((d) => ({
                    value: d.key,
                    label: `${formatShortDay(d.date)} (${d.count})`,
                  })),
                ]}
                value={filter.day}
                onChange={(day) => setFilter({ ...filter, day })}
              />
              {data.areas.length > 1 && (
                <ChipGroup
                  label="Area"
                  options={[
                    { value: '', label: 'All areas' },
                    ...data.areas.map((a) => ({ value: a.id, label: a.name })),
                  ]}
                  value={filter.area}
                  onChange={(area) => setFilter({ ...filter, area })}
                />
              )}
            </Card>
            <Homes homes={data.homes} />
            {data.preview && (
              <Card title="What customers receive">
                <p className="max-w-xl rounded-card bg-slate-100 p-4 whitespace-pre-line">
                  {data.preview}
                </p>
                <p className="mt-2 text-small text-slate-700">
                  The email has an <strong>Order now</strong> button, and a link that stops these
                  emails. Each home gets one reminder per refill.
                </p>
              </Card>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}
