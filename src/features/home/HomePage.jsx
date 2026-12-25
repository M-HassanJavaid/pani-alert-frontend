import { useQuery } from '@tanstack/react-query';
import { Droplets, UsersRound } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Banner,
  ButtonLink,
  Card,
  EmptyState,
  Loaded,
  Progress,
  Skeleton,
  StatusTag,
  Table,
} from '@/components/ui/index.js';
import { nextStep, useOrders } from '@/features/orders/common.jsx';
import { orderColumns } from '@/features/orders/OrdersPage.jsx';
import { api } from '@/lib/api.js';
import { useMe } from '@/lib/hooks.js';
import {
  formatDate,
  formatGallons,
  formatMoney,
  formatNumber,
  formatWeekday,
  formatWindow,
} from '@/shared/index.js';

const small = <Skeleton className="h-24" />;

function NextRefill({ homeId }) {
  const refill = useQuery({
    queryKey: ['refill', homeId],
    queryFn: () => api.get(`/homes/${homeId}/refill`),
  });
  return (
    <Card title="Next refill">
      <Loaded query={refill} skeleton={small}>
        {({ estimate }) => {
          if (!estimate)
            return (
              <p className="text-slate-700">
                We will learn your refill cycle after your first two deliveries.
              </p>
            );
          const due = new Date(estimate.nextRefillAt) <= new Date();
          const percent = Math.round(estimate.tankLevel * 100);
          return (
            <>
              <p className="mb-3 text-h3 font-semibold">
                {due
                  ? 'Your tank may already be running low'
                  : `Your tank may run low around ${formatWeekday(estimate.nextRefillAt)}, ${formatDate(estimate.nextRefillAt).slice(4)}`}
              </p>
              <Progress
                label="Estimated tank level"
                value={estimate.tankLevel}
                text={`About ${percent}% left`}
              />
              <p className="mt-2 text-small text-slate-700">
                About {percent}% left.{' '}
                {estimate.rough
                  ? 'This is a rough estimate from your first deliveries.'
                  : `You refill about every ${Math.round(estimate.cycleDays)} days, usually ${formatGallons(estimate.usualGallons)}.`}{' '}
                Last delivery {formatDate(estimate.lastDeliveryAt)}.
              </p>
            </>
          );
        }}
      </Loaded>
    </Card>
  );
}

const LINES = {
  requested: 'Waiting for the tanker owner to accept.',
  accepted: 'Accepted. We will tell you when the tanker leaves.',
  en_route: 'Your tanker is on the way.',
  delivered: 'Delivered. Please confirm the gallons you received.',
};

function ActiveOrder({ order }) {
  const step = nextStep(order);
  return (
    <Card title="Active order" highlight action={<StatusTag status={order.status} />}>
      <p className="font-semibold">
        {formatGallons(order.gallons)}, {formatWindow(order.windowStart, order.windowEnd)}
      </p>
      <p className="mb-4 text-slate-700">
        {order.stopLocked
          ? 'The delivery code did not match. Our support team will call you to sort it out.'
          : LINES[order.status]}
      </p>
      <ButtonLink to={step.to}>{step.label}</ButtonLink>
    </Card>
  );
}

function NeedWater({ firstPool }) {
  return (
    <Card title="Need water?">
      <p className="mb-4 text-slate-700">
        Order in a minute. Share the trip with neighbours to pay less.
      </p>
      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/c/order" icon={Droplets}>
          Order water
        </ButtonLink>
        {firstPool && (
          <ButtonLink variant="secondary" to={`/c/order?pool=${firstPool.id}`}>
            Join a neighbour&apos;s trip
          </ButtonLink>
        )}
      </div>
    </Card>
  );
}

function NeighbourAlerts({ pools, canJoin }) {
  return (
    <Card title="Neighbour alerts">
      <Loaded query={pools} skeleton={small}>
        {(list) =>
          list.length ? (
            <ul className="divide-y divide-line">
              {list.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold">Tanker on {p.lane}</p>
                    <p className="text-small text-slate-700">
                      {formatWindow(p.windowStart, p.windowEnd)}
                    </p>
                    <p className="text-small text-slate-700">
                      {formatNumber(p.filledGallons)} of {formatGallons(p.capacityGallons)} filled
                    </p>
                  </div>
                  {canJoin && (
                    <ButtonLink small to={`/c/order?pool=${p.id}`}>
                      Join this trip<span className="sr-only"> on {p.lane}</span>
                    </ButtonLink>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={UsersRound}>
              No neighbour has an open trip right now. We email you when one does.
            </EmptyState>
          )
        }
      </Loaded>
    </Card>
  );
}

export function HomePage() {
  const { data: me } = useMe();
  const { state } = useLocation();
  const orders = useOrders({ limit: 4 });
  const pools = useQuery({
    queryKey: ['nearby-pools', me.home.id],
    queryFn: () => api.get(`/homes/${me.home.id}/nearby-pools`),
    refetchInterval: 30_000,
  });
  const active = orders.data?.items.find(nextStep);
  return (
    <>
      <PageHeader title={me.name ? `Salaam, ${me.name}` : 'Salaam'} detail={me.home.label} />
      {state?.confirmed !== undefined && (
        <div className="mb-4">
          <Banner variant="success" title="Delivery confirmed">
            You paid {formatMoney(state.confirmed)}. Your refill estimate is up to date.
          </Banner>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="grid gap-4">
          <NextRefill homeId={me.home.id} />
          <Loaded query={orders}>
            {({ items }) => (
              <>
                {active ? (
                  <ActiveOrder order={active} />
                ) : (
                  <NeedWater firstPool={pools.data?.[0]} />
                )}
                {items.length > 0 && (
                  <Card
                    title="Recent orders"
                    action={
                      <ButtonLink small variant="secondary" to="/c/orders">
                        See all<span className="sr-only"> orders</span>
                      </ButtonLink>
                    }
                  >
                    <Table caption="Recent orders" columns={orderColumns} rows={items} />
                  </Card>
                )}
              </>
            )}
          </Loaded>
        </div>
        <div className="grid gap-4">
          <NeighbourAlerts pools={pools} canJoin={orders.isSuccess && !active} />
          <Card title="Why pool?">
            <p className="text-slate-700">
              A tanker pays for one trip however many homes it fills. When neighbours share, each
              home pays only part of the delivery charge. The water price stays the same.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
