import { Search as SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  Loaded,
  Pager,
  StatusTag,
  Table,
  Tag,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { ORDER_STATUS_LABELS, formatGallons, formatMoney, formatWindow } from '@/shared/index.js';
import { Search, dateTime, useAdminList, useAdminMutation } from './common.jsx';

function BlockButton({ customer }) {
  const [asking, setAsking] = useState(false);
  const blocked = customer.status === 'blocked';
  const change = useAdminMutation(
    () =>
      api.patch(`/admin/users/${customer.id}/status`, { status: blocked ? 'active' : 'blocked' }),
    blocked ? 'Customer unblocked' : 'Customer blocked',
    () => setAsking(false),
  );
  if (customer.status === 'deleted') return <Tag>Account deleted</Tag>;
  return (
    <>
      <Button small variant={blocked ? 'secondary' : 'destructive'} onClick={() => setAsking(true)}>
        {blocked ? 'Unblock customer' : 'Block customer'}
      </Button>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title={blocked ? 'Unblock this customer?' : 'Block this customer?'}
        description={
          blocked
            ? 'They can sign in and order again.'
            : 'They are signed out everywhere and cannot sign in again.'
        }
      >
        <div className="grid gap-3">
          {change.isError && <ErrorBanner error={change.error} />}
          <Button
            variant={blocked ? 'primary' : 'destructive'}
            online
            busy={change.isPending}
            onClick={() => change.mutate()}
          >
            {blocked ? 'Unblock' : 'Block'}
          </Button>
        </div>
      </Dialog>
    </>
  );
}

const Order = ({ order }) => (
  <div className="grid gap-4">
    <p>
      <StatusTag status={order.status} />
      {order.reason && <span className="ml-2">{order.reason}</span>}
    </p>
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {[
        ['Home', `${order.home}, ${order.area}`],
        ['Owner', order.ownerName],
        ['Delivery', formatWindow(order.windowStart, order.windowEnd)],
        ['Amount', `${formatGallons(order.gallons)}, ${formatMoney(order.amount)}`],
        ['Type', order.mode === 'pool' ? 'Shared' : 'Solo'],
        ['Customer', order.customer.name ?? 'No name'],
        ['Email', order.customer.email],
        ['Phone', order.customer.phone ?? 'None'],
      ].map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-slate-700">{term}</dt>
          <dd className="font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
    <div>
      <h3 className="mb-2">Timeline</h3>
      <ol className="grid gap-2 border-l-2 border-line pl-4">
        {order.timeline.map((t, i) => (
          <li key={i}>
            <span className="font-medium">{ORDER_STATUS_LABELS[t.status] ?? t.status}</span>
            <span className="block text-small text-slate-700">
              {dateTime(t.at)}, by {t.by}
            </span>
          </li>
        ))}
      </ol>
    </div>
    <BlockButton customer={order.customer} />
  </div>
);

export function OrdersPage() {
  const { list, filter, setFilter, setPage } = useAdminList('orders', { q: '' });
  const [openId, setOpenId] = useState(null);
  const open = list.data?.items.find((o) => o.id === openId);
  const columns = [
    {
      key: 'number',
      label: 'Order',
      render: (o) => (
        <button
          type="button"
          className="min-h-11 font-medium text-tide-600 underline"
          onClick={() => setOpenId(o.id)}
        >
          {o.number}
        </button>
      ),
    },
    { key: 'home', label: 'Home' },
    { key: 'ownerName', label: 'Owner' },
    { key: 'when', label: 'Delivery', render: (o) => formatWindow(o.windowStart, o.windowEnd) },
    { key: 'amount', label: 'Amount', render: (o) => formatMoney(o.amount) },
    { key: 'status', label: 'Status', render: (o) => <StatusTag status={o.status} /> },
  ];
  return (
    <>
      <PageHeader title="Orders" />
      <Card>
        <Search
          label="Search orders"
          helper="Email, phone, order number, house number or lane"
          value={filter.q}
          onChange={(q) => setFilter({ q })}
        />
        <Loaded query={list}>
          {({ items, meta }) =>
            items.length ? (
              <>
                <Table caption="Orders" columns={columns} rows={items} />
                <Pager meta={meta} onPage={setPage} />
              </>
            ) : (
              <EmptyState icon={SearchIcon}>No orders found.</EmptyState>
            )
          }
        </Loaded>
      </Card>
      {open && (
        <Dialog open side onClose={() => setOpenId(null)} title={open.number}>
          <Order order={open} />
        </Dialog>
      )}
    </>
  );
}
