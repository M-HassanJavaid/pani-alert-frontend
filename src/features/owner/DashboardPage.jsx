import { Bell } from 'lucide-react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Banner,
  BarChart,
  ButtonLink,
  Card,
  EmptyState,
  Loaded,
  ProbabilityBar,
  Tile,
} from '@/components/ui/index.js';
import {
  formatDate,
  formatGallons,
  formatMoney,
  formatNumber,
  formatShortDay,
  formatTime,
} from '@/shared/index.js';
import { useOwnerQuery } from './common.jsx';

export const WeekChart = ({ week }) => (
  <Card title="Gallons delivered this week">
    <BarChart
      label="Gallons delivered each day"
      bars={week.map((d) => ({ key: d.date, label: formatShortDay(d.date), value: d.gallons }))}
    />
  </Card>
);

function NowCard({ data }) {
  if (data.tripInProgress)
    return (
      <Card title="Trip in progress" highlight>
        <p className="mb-3">
          You are delivering {formatGallons(data.tripInProgress.totalGallons)}.
        </p>
        <ButtonLink to="/o/trip">Go to the trip</ButtonLink>
      </Card>
    );
  if (data.requests)
    return (
      <Card title={data.requests === 1 ? 'New request' : 'New requests'} highlight>
        <p className="mb-3">
          {data.requests === 1 ? '1 trip is' : `${data.requests} trips are`} waiting for your
          answer.
        </p>
        <ButtonLink to="/o/requests">Review requests</ButtonLink>
      </Card>
    );
  return (
    <Card title="No new requests">
      <p className="text-slate-700">We email you as soon as one arrives.</p>
    </Card>
  );
}

const Flags = ({ flags }) => (
  <Card title="Short deliveries reported" warning>
    <ul className="grid gap-3">
      {flags.map((f) => (
        <li key={f.id}>
          <p className="font-semibold">{f.home}</p>
          <p className="text-slate-700">
            Received {formatNumber(f.claimedGallons)} of {formatGallons(f.orderedGallons)},{' '}
            {formatDate(f.at)}
          </p>
          {f.note && <p className="text-slate-700">“{f.note}”</p>}
        </li>
      ))}
    </ul>
  </Card>
);

const Likely = ({ items }) => (
  <Card title="Likely orders in the next 24 hours">
    {items.length ? (
      <ul className="mb-3 divide-y divide-line">
        {items.map((i) => (
          <li key={i.homeId} className="flex items-center justify-between gap-3 py-2">
            <span className="font-medium">{i.home}</span>
            <ProbabilityBar percent={i.probability} />
          </li>
        ))}
      </ul>
    ) : (
      <p className="mb-3 text-slate-700">No home reaches your alert level right now.</p>
    )}
    <ButtonLink variant="secondary" to="/o/alerts">
      See forecast and alerts
    </ButtonLink>
  </Card>
);

const Activity = ({ items }) => (
  <Card title="Latest activity">
    {items.length ? (
      <ul className="divide-y divide-line">
        {items.map((n) => (
          <li key={n.id} className="flex justify-between gap-3 py-2">
            <span>
              <span className="font-medium">{n.title}</span>
              {n.body && <span className="block text-small text-slate-700">{n.body}</span>}
            </span>
            <span className="shrink-0 text-small text-slate-500">
              {formatDate(n.at)}, {formatTime(n.at)}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <EmptyState icon={Bell}>Requests and deliveries will show here.</EmptyState>
    )}
  </Card>
);

export function DashboardPage() {
  const dashboard = useOwnerQuery('/dashboard', { refetchInterval: 15_000 });
  return (
    <>
      <PageHeader title="Dashboard" />
      <Loaded query={dashboard}>
        {(data) => (
          <div className="grid gap-4">
            {data.paused && (
              <Banner
                variant="warning"
                title="Your service is paused"
                action={
                  <ButtonLink small variant="secondary" to="/o/settings">
                    Open settings
                  </ButtonLink>
                }
              >
                Customers cannot send you new requests.
              </Banner>
            )}
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Tile label="Trips today" value={data.today.trips} />
              <Tile label="Delivered today" value={formatGallons(data.today.gallons)} />
              <Tile label="Earned today" value={formatMoney(data.today.earned)} />
              <Tile
                label="Customer rating"
                value={data.today.rating ?? 'None yet'}
                detail={data.today.rating && `${data.today.ratingCount} ratings, out of 5`}
              />
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="grid gap-4">
                <NowCard data={data} />
                {data.flags.length > 0 && <Flags flags={data.flags} />}
                <Card title="Due soon">
                  <p className="mb-3">
                    {data.dueSoon === 1
                      ? '1 home should run low'
                      : `${data.dueSoon} homes should run low`}{' '}
                    in the next four days.
                  </p>
                  <ButtonLink variant="secondary" to="/o/due">
                    See the list and send reminders
                  </ButtonLink>
                </Card>
                <WeekChart week={data.week} />
              </div>
              <div className="grid gap-4">
                <Likely items={data.likely} />
                <Activity items={data.activity} />
              </div>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
