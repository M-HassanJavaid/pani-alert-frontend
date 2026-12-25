import { Phone } from 'lucide-react';
import { PageHeader } from '@/app/Layout.jsx';
import { RouteMap } from '@/components/lazyMap.jsx';
import { Banner, ButtonLink, Card, Stepper, VerifiedBadge } from '@/components/ui/index.js';
import { formatPhone, formatWindow } from '@/shared/index.js';
import { CancelOrder, CurrentOrder, NoOrder } from './common.jsx';

const STEPS = ['Requested', 'Assigned', 'On the way', 'Delivering', 'Done'];

function progress({ status, tracking }) {
  if (status === 'requested') return 0;
  if (status === 'accepted') return 1;
  if (status === 'en_route') return tracking?.stopStatus === 'pending' ? 2 : 3;
  return STEPS.length;
}

function sentence(order) {
  const { status, tracking } = order;
  if (status === 'requested') return 'Waiting for the tanker owner to accept.';
  if (status === 'accepted')
    return `Booked for ${formatWindow(order.windowStart, order.windowEnd)}. We update this page when the tanker leaves.`;
  if (status !== 'en_route') return 'Your water has been delivered.';
  switch (tracking?.stopStatus) {
    case 'arrived':
      return 'The tanker is at your gate.';
    case 'filling':
      return 'Your tank is filling. Give the driver your code when it is done.';
    case 'failed_code':
      return 'The delivery code did not match. Our support team will call you to sort it out.';
    default: {
      const { stopsBefore, etaMinutes } = tracking;
      const position = stopsBefore
        ? `${stopsBefore} ${stopsBefore === 1 ? 'stop' : 'stops'} before yours`
        : 'You are the next stop';
      return `${position} · about ${etaMinutes} min away`;
    }
  }
}

function OwnerCard({ owner }) {
  return (
    <Card title="Tanker owner">
      <p className="font-semibold">{owner.businessName}</p>
      {owner.verified && <VerifiedBadge />}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-slate-500">Vehicle</dt>
        <dd>{owner.vehicleNo}</dd>
        <dt className="text-slate-500">Rating</dt>
        <dd>{owner.rating ? `${owner.rating} of 5 (${owner.ratingCount})` : 'New'}</dd>
        {owner.driverName && (
          <>
            <dt className="text-slate-500">Driver</dt>
            <dd>{owner.driverName}</dd>
          </>
        )}
      </dl>
      {owner.driverPhone && (
        <a
          href={`tel:${owner.driverPhone}`}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-button border-[1.5px] border-tide-600 bg-white px-4 font-semibold text-tide-600 hover:bg-tide-50"
        >
          <Phone aria-hidden size={20} strokeWidth={1.75} />
          Call driver
          <span className="sr-only"> on {formatPhone(owner.driverPhone)}</span>
        </a>
      )}
    </Card>
  );
}

function Track({ order }) {
  if (['declined', 'cancelled', 'expired'].includes(order.status))
    return <NoOrder>There is no tanker to track for this order.</NoOrder>;
  const done = !['requested', 'accepted', 'en_route'].includes(order.status);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
      <div className="grid gap-4">
        <Card>
          <Stepper label="Delivery progress" steps={STEPS} current={progress(order)} />
          <p className="mt-4 text-h3 font-semibold" aria-live="polite">
            {sentence(order)}
          </p>
        </Card>
        {!done && order.tracking && (
          <Card title="Route">
            <RouteMap
              label="Map from the tanker's start to your home"
              start={order.tracking.tankerStart}
              stops={[{ ...order.home.location, label: order.home.label }]}
            />
            <p className="mt-2 text-small text-slate-500">
              This shows where the tanker starts and your home, not where it is right now.
            </p>
          </Card>
        )}
      </div>
      <div className="grid gap-4">
        {order.status === 'requested' && (
          <Banner
            action={
              <ButtonLink small to={`/c/request?order=${order.id}`}>
                View request
              </ButtonLink>
            }
          >
            You will see the driver here once your order is accepted.
          </Banner>
        )}
        {order.deliveryCode && (
          <Card title="Your delivery code" highlight>
            <p className="font-mono text-code font-semibold tracking-[0.3em]">
              {order.deliveryCode}
            </p>
            <p className="mt-2 text-slate-700">
              Give this to the driver only when filling is finished.
            </p>
          </Card>
        )}
        {order.status === 'delivered' && (
          <ButtonLink block to={`/c/confirm?order=${order.id}`}>
            Confirm what you received
          </ButtonLink>
        )}
        {order.owner.driverPhone && <OwnerCard owner={order.owner} />}
        <CancelOrder order={order} />
      </div>
    </div>
  );
}

export const TrackPage = () => (
  <>
    <PageHeader title="Track your tanker" />
    <CurrentOrder>{(order) => <Track order={order} />}</CurrentOrder>
  </>
);
