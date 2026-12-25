import { useQuery } from '@tanstack/react-query';
import { UsersRound } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import { Card, EmptyState, Input, Loaded, Pager, Table, Tag } from '@/components/ui/index.js';
import { api, queryString } from '@/lib/api.js';
import { useDebounced } from '@/lib/hooks.js';
import { formatDate, formatGallons } from '@/shared/index.js';
import { HomeLink } from './DuePage.jsx';
import { describeCycle } from './common.jsx';

const columns = [
  { key: 'home', label: 'Home', render: (r) => <HomeLink row={r} /> },
  { key: 'area', label: 'Area' },
  { key: 'cycleDays', label: 'Refills', render: (r) => describeCycle(r.cycleDays) },
  {
    key: 'usualGallons',
    label: 'Usual order',
    render: (r) => (r.usualGallons ? formatGallons(r.usualGallons) : 'Not known yet'),
  },
  {
    key: 'lastDeliveryAt',
    label: 'Last delivery',
    render: (r) => (r.lastDeliveryAt ? formatDate(r.lastDeliveryAt) : 'None yet'),
  },
  {
    key: 'emailConsent',
    label: 'Reminders',
    render: (r) =>
      r.emailConsent ? (
        <Tag variant="success">Opted in</Tag>
      ) : (
        <Tag variant="warning">Opted out</Tag>
      ),
  },
].map((c) => ({ ...c, sortable: true }));

export function CustomersPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ key: 'lastDeliveryAt', dir: 'desc' });
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const query = queryString({ q, sort: sort.key, dir: sort.dir, page });
  const customers = useQuery({
    queryKey: ['owner', 'customers', query],
    queryFn: () => api.page(`/owner/customers${query}`),
    placeholderData: (old) => old,
  });
  const onSort = (key) => {
    setSort({ key, dir: sort.key === key && sort.dir === 'asc' ? 'desc' : 'asc' });
    setPage(1);
  };
  return (
    <>
      <PageHeader
        title="Customers"
        detail="Homes you have delivered to, or that have an order now."
      />
      <Card>
        <Input
          label="Search by home or area"
          type="search"
          className="mb-4 max-w-md"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Loaded query={customers}>
          {({ items, meta }) =>
            items.length ? (
              <>
                <Table
                  caption="Customers"
                  {...{ columns, sort, onSort }}
                  rows={items}
                  rowKey={(r) => r.homeId}
                />
                <Pager meta={meta} onPage={setPage} />
              </>
            ) : (
              <EmptyState icon={UsersRound}>
                {q ? 'No home matches your search.' : 'Homes appear here after their first order.'}
              </EmptyState>
            )
          }
        </Loaded>
      </Card>
    </>
  );
}
