import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Mail, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  Dialog,
  ErrorBanner,
  PoolBar,
  Table,
  Tag,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { formatGallons, formatMoney, formatTime, formatWindow } from '@/shared/index.js';
import { CurrentOrder, PriceBreakdown, nextStep } from './common.jsx';

const orderAgain = <ButtonLink to="/c/order">Order again</ButtonLink>;

function StatusBanner({ order }) {
  const step = nextStep(order);
  const go = step && <ButtonLink to={step.to}>{step.label}</ButtonLink>;
  switch (order.status) {
    case 'requested':
      return (
        <Banner title="Request sent">
          We will email you when {order.owner.businessName} accepts.
        </Banner>
      );
    case 'accepted':
    case 'en_route':
      return (
        <Banner
          variant="success"
          title={order.status === 'accepted' ? 'Accepted' : 'Your tanker is on the way'}
          action={go}
        >
          {order.owner.businessName} is bringing your water.
        </Banner>
      );
    case 'delivered':
      return (
        <Banner variant="success" title="Delivered" action={go}>
          Tell us how many gallons you received.
        </Banner>
      );
    case 'declined':
      return (
        <Banner variant="danger" title="The owner could not take this trip" action={orderAgain}>
          {order.reason && `Reason: ${order.reason}. `}Nothing was charged.
        </Banner>
      );
    case 'expired':
      return (
        <Banner variant="warning" title="The owner did not answer in time" action={orderAgain}>
          Nothing was charged. You can order again now.
        </Banner>
      );
    case 'cancelled':
      return (
        <Banner title="This order was cancelled" action={orderAgain}>
          {order.reason}
        </Banner>
      );
    default:
      return (
        <Banner variant="success" title="This order is finished" action={orderAgain}>
          {formatGallons(order.deliveredGallons)} received, {formatMoney(order.amount)} paid.
        </Banner>
      );
  }
}

function InviteDialog({ poolId, onClose }) {
  const invite = useMutation({ mutationFn: () => api.post(`/pools/${poolId}/invite`) });
  const { data } = invite;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.text);
      toast('Invite copied');
    } catch {
      toast('Copying is blocked. Select the text instead.');
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="Invite a neighbour"
      description="Send this message yourself, so your neighbour knows it is from you."
    >
      {invite.isIdle && (
        <Button block online onClick={() => invite.mutate()}>
          Create invite
        </Button>
      )}
      {invite.isPending && <p role="status">Preparing your invite…</p>}
      {invite.isError && <ErrorBanner error={invite.error} onRetry={() => invite.mutate()} />}
      {data && (
        <div className="grid gap-3">
          <p className="rounded-card bg-slate-100 p-3 break-words select-all">{data.text}</p>
          <a
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-button bg-tide-600 px-4 font-semibold text-white hover:bg-tide-700"
            href={`mailto:?subject=${encodeURIComponent('Share a water tanker')}&body=${encodeURIComponent(data.text)}`}
          >
            <Mail aria-hidden size={20} strokeWidth={1.75} />
            Open in my email app
          </a>
          <Button variant="secondary" icon={Copy} onClick={copy}>
            Copy the message
          </Button>
        </div>
      )}
    </Dialog>
  );
}

/** Asks before a change to the order, then shows the result. */
function ConfirmDialog({ title, description, action, path, done, variant, onClose }) {
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: () => api.post(path),
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', order.id], order);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast(done);
      onClose();
    },
  });
  return (
    <Dialog open onClose={onClose} title={title} description={description}>
      <div className="grid gap-3">
        {run.isError && <ErrorBanner error={run.error} />}
        <Button variant={variant} online busy={run.isPending} onClick={() => run.mutate()}>
          {action}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Keep my order
        </Button>
      </div>
    </Dialog>
  );
}

const memberColumns = [
  {
    key: 'label',
    label: 'Home',
    render: (m) => (
      <>
        {m.label}
        {m.isYou && ' (you)'}
      </>
    ),
  },
  { key: 'gallons', label: 'Gallons', render: (m) => formatGallons(m.gallons) },
  { key: 'total', label: 'Pays', render: (m) => formatMoney(m.total) },
];

function SharedTrip({ order, onInvite, onSwitch }) {
  const { pool } = order;
  const waiting = order.status === 'requested';
  return (
    <Card title="Shared trip" action={<Tag variant="info">{pool.members.length} in this trip</Tag>}>
      <PoolBar members={pool.members} capacity={pool.capacityGallons} />
      <div className="mt-3">
        <Table
          caption="Homes sharing this trip"
          columns={memberColumns}
          rows={pool.members}
          rowKey={(m) => `${m.label}-${m.gallons}-${m.isYou}`}
        />
      </div>
      {waiting && (
        <>
          <p className="my-3 text-small text-slate-700">
            {pool.open
              ? `Neighbours can join until ${formatTime(pool.cutoffAt)}. Your price can only go down.`
              : 'This trip is closed to new neighbours and waiting for the owner.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {pool.open && (
              <Button icon={UserPlus} onClick={onInvite}>
                Invite a neighbour
              </Button>
            )}
            <Button variant="secondary" onClick={onSwitch}>
              Switch to solo
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

const ALERT_TEXT = {
  queued: 'Alert waiting for morning',
  sent: 'Alert sent',
  failed: 'Not reached',
};

function Alerts({ order }) {
  if (order.status !== 'requested') return null;
  const { alerts } = order;
  return (
    <Card title="Neighbours alerted by email">
      {alerts.length === 0 ? (
        <p className="text-slate-700">No homes near you have email alerts on yet.</p>
      ) : (
        <>
          <p className="mb-2 text-slate-700">
            We told {alerts.length} {alerts.length === 1 ? 'home' : 'homes'} within 500 m.
          </p>
          <ul className="divide-y divide-line">
            {alerts.map((a, i) => (
              <li key={a.label + i} className="flex justify-between gap-3 py-2">
                <span>{a.label}</span>
                {a.joinedGallons ? (
                  <Tag variant="success">Joined {formatGallons(a.joinedGallons)}</Tag>
                ) : (
                  <Tag>{ALERT_TEXT[a.status]}</Tag>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function Request({ order }) {
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const active = ['requested', 'accepted'].includes(order.status);
  return (
    <div className="grid gap-4">
      <StatusBanner order={order} />
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="grid gap-4">
          {order.mode === 'pool' && order.pool.members.some((m) => m.isYou) && (
            <SharedTrip
              order={order}
              onInvite={() => setDialog('invite')}
              onSwitch={() => setDialog('switch')}
            />
          )}
          <Alerts order={order} />
        </div>
        <Card title="Your order">
          <p className="mb-1 font-semibold">{formatWindow(order.windowStart, order.windowEnd)}</p>
          <p className="mb-3 text-slate-700">{order.home.label}</p>
          <PriceBreakdown price={order.price} gallons={order.gallons} />
          <p className="mt-2 text-small text-slate-500">
            Order {order.number}. Pay cash on delivery.
          </p>
          {active && (
            <div className="mt-4">
              <Button variant="destructive" block onClick={() => setDialog('cancel')}>
                Cancel request
              </Button>
              <p className="mt-2 text-small text-slate-700">
                Free to cancel until the tanker is on the way.
              </p>
            </div>
          )}
        </Card>
      </div>
      {dialog === 'invite' && <InviteDialog poolId={order.pool.id} onClose={close} />}
      {dialog === 'switch' && (
        <ConfirmDialog
          title="Switch to solo?"
          description={`You leave the shared trip and pay ${formatMoney(order.price.soloTotal)} instead of ${formatMoney(order.price.total)}.`}
          action="Switch to solo"
          path={`/orders/${order.id}/switch-to-solo`}
          done="Switched to solo"
          onClose={close}
        />
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog
          title="Cancel this order?"
          description="Nothing is charged. Neighbours in the trip keep their price."
          action="Cancel my order"
          variant="destructive"
          path={`/orders/${order.id}/cancel`}
          done="Order cancelled"
          onClose={close}
        />
      )}
    </div>
  );
}

export const RequestPage = () => (
  <>
    <PageHeader title="Your request" />
    <CurrentOrder>{(order) => <Request order={order} />}</CurrentOrder>
  </>
);
