import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  ButtonLink,
  Card,
  ChipGroup,
  Dialog,
  Loaded,
  Pager,
  StatusTag,
  Table,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import {
  ORDER_STATUS_LABELS,
  formatDate,
  formatGallons,
  formatMoney,
  formatTime,
  formatWindow,
} from '@/shared/index.js';
import { MessageList } from '../messages/MessageList.jsx';
import { useMessages } from '../messages/MessagesPage.jsx';
import { NoOrder, PriceBreakdown, nextStep, useOrders } from './common.jsx';

/** Columns shared by Home (last four) and My orders. */
export const orderColumns = [
  { key: 'date', label: 'Date', render: (o) => formatDate(o.windowStart) },
  { key: 'gallons', label: 'Gallons', render: (o) => formatGallons(o.gallons) },
  { key: 'mode', label: 'Type', render: (o) => (o.mode === 'pool' ? 'Shared' : 'Solo') },
  { key: 'ownerName', label: 'Tanker' },
  { key: 'amount', label: 'Amount', render: (o) => formatMoney(o.amount) },
  {
    key: 'status',
    label: 'Status',
    render: (o) => <StatusTag status={o.status} flagged={o.flagged} />,
  },
];

function OrderMessages({ orderId }) {
  return (
    <Loaded query={useMessages()}>
      {(messages) => {
        const own = messages.filter((m) => m.orderId === orderId);
        return own.length ? (
          <MessageList label="Emails about this order" messages={own} />
        ) : (
          <p className="text-slate-700">No messages for this order.</p>
        );
      }}
    </Loaded>
  );
}

function OrderDrawer({ row, onClose }) {
  const query = useQuery({
    queryKey: ['orders', row.id],
    queryFn: () => api.get(`/orders/${row.id}`),
  });
  const step = nextStep(row);
  return (
    <Dialog side open onClose={onClose} title={`Order ${row.number}`}>
      <Loaded query={query}>
        {(order) => (
          <div className="grid gap-5">
            <div>
              <StatusTag status={order.status} flagged={order.flagged} />
              <p className="mt-2 font-semibold">
                {formatWindow(order.windowStart, order.windowEnd)}
              </p>
              <p className="text-slate-700">
                {order.home.label}, {order.owner.businessName}
              </p>
              {order.reason && <p className="text-slate-700">{order.reason}</p>}
            </div>
            <section>
              <h3>Receipt</h3>
              <PriceBreakdown price={order.price} gallons={order.gallons} />
              {order.amount !== order.price.total && (
                <p className="mt-1 font-semibold">
                  Adjusted to {formatMoney(order.amount)} for{' '}
                  {formatGallons(order.deliveredGallons ?? 0)} received
                </p>
              )}
            </section>
            {order.deliveryCode && (
              <section>
                <h3>Delivery code</h3>
                <p className="font-mono text-code font-semibold tracking-[0.3em]">
                  {order.deliveryCode}
                </p>
              </section>
            )}
            <section>
              <h3>Timeline</h3>
              <ol className="mt-1">
                {order.timeline.map((t) => (
                  <li key={t.status + t.at} className="flex justify-between gap-3 py-1">
                    <span>{ORDER_STATUS_LABELS[t.status]}</span>
                    <span className="text-slate-500">
                      {formatDate(t.at)}, {formatTime(t.at)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
            <section>
              <h3 className="mb-2">Messages</h3>
              <OrderMessages orderId={order.id} />
            </section>
            {step && (
              <ButtonLink block to={step.to}>
                {step.label}
              </ButtonLink>
            )}
          </div>
        )}
      </Loaded>
    </Dialog>
  );
}

export function OrdersPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const orders = useOrders({ status, page });
  const columns = [
    ...orderColumns,
    {
      key: 'open',
      label: 'Details',
      hideLabel: true,
      render: (o) => (
        <Button small variant="secondary" onClick={() => setOpen(o)}>
          Open<span className="sr-only"> order {o.number}</span>
        </Button>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="My orders" action={<ButtonLink to="/c/order">Order water</ButtonLink>} />
      <div className="mb-4">
        <ChipGroup
          label="Show"
          hideLabel
          options={[
            { value: '', label: 'All' },
            { value: 'active', label: 'Active' },
          ]}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
      </div>
      <Loaded query={orders}>
        {({ items, meta }) =>
          items.length ? (
            <Card>
              <Table caption="My orders" columns={columns} rows={items} />
              <Pager meta={meta} onPage={setPage} />
            </Card>
          ) : (
            <NoOrder>
              {status ? 'You have no active order.' : 'Your orders will appear here.'}
            </NoOrder>
          )
        }
      </Loaded>
      {open && <OrderDrawer row={open} onClose={() => setOpen(null)} />}
    </>
  );
}
