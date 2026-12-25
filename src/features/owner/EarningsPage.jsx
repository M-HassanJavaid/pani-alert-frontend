import { Download, Receipt } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Loaded,
  Table,
  Tag,
  Tile,
} from '@/components/ui/index.js';
import { queryString } from '@/lib/api.js';
import { formatDate, formatGallons, formatMoney, formatTime, localDayKey } from '@/shared/index.js';
import { WeekChart } from './DashboardPage.jsx';
import { useOwnerQuery } from './common.jsx';

const columns = [
  { key: 'at', label: 'When', render: (t) => `${formatDate(t.at)}, ${formatTime(t.at)}` },
  { key: 'area', label: 'Area' },
  { key: 'gallons', label: 'Gallons', render: (t) => formatGallons(t.gallons) },
  { key: 'earned', label: 'Earned', render: (t) => formatMoney(t.earned) },
  {
    key: 'flagged',
    label: 'Notes',
    render: (t) => (t.flagged ? <Tag variant="warning">Short delivery</Tag> : 'None'),
  },
];

const quote = (value) => `"${String(value).replace(/"/g, '""')}"`;
export const toCsv = (trips) =>
  [
    ['Date', 'Time', 'Area', 'Gallons', 'Earned (Rs)', 'Short delivery'],
    ...trips.map((t) => [
      localDayKey(new Date(t.at)),
      formatTime(t.at),
      t.area,
      t.gallons,
      t.earned,
      t.flagged ? 'Yes' : 'No',
    ]),
  ]
    .map((row) => row.map(quote).join(','))
    .join('\r\n');

function download(data) {
  const url = URL.createObjectURL(new Blob([toCsv(data.trips)], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `paani-alert-trips-${data.from}-to-${data.to}.csv`,
  });
  link.click();
  URL.revokeObjectURL(url);
}

function Range({ from, to, onChange }) {
  const today = localDayKey(new Date());
  const field = (name, label, limits) => (
    <Input
      label={label}
      type="date"
      value={name === 'from' ? from : to}
      onChange={(e) => e.target.value && onChange({ from, to, [name]: e.target.value })}
      {...limits}
    />
  );
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      {field('from', 'From', { max: to })}
      {field('to', 'To', { min: from, max: today })}
    </div>
  );
}

export function EarningsPage() {
  const [range, setRange] = useState({});
  const earnings = useOwnerQuery(`/earnings${queryString(range)}`, {
    placeholderData: (old) => old,
  });
  return (
    <>
      <PageHeader title="Earnings" />
      <Loaded query={earnings}>
        {(data) => (
          <div className="grid gap-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Tile label="Earned today" value={formatMoney(data.today.earned)} />
              <Tile label="Trips today" value={data.today.trips} />
              <Tile label="Average per trip" value={formatMoney(data.range.averagePerTrip)} />
            </div>
            <WeekChart week={data.week} />
            <Card
              title="Trips"
              action={
                data.trips.length > 0 && (
                  <Button small variant="secondary" icon={Download} onClick={() => download(data)}>
                    Download CSV
                  </Button>
                )
              }
            >
              <Range from={data.from} to={data.to} onChange={setRange} />
              <p className="mb-3">
                <strong>{formatMoney(data.range.earned)}</strong> for{' '}
                {formatGallons(data.range.gallons)}
                {data.range.adjusted > 0 &&
                  `, after ${formatMoney(data.range.adjusted)} taken off for short deliveries`}
                .
              </p>
              {data.trips.length ? (
                <Table caption="Finished trips" columns={columns} rows={data.trips} />
              ) : (
                <EmptyState icon={Receipt}>No finished trips on these dates.</EmptyState>
              )}
            </Card>
          </div>
        )}
      </Loaded>
    </>
  );
}
