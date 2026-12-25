import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Droplets } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  ButtonLink,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  Loaded,
  cx,
} from '@/components/ui/index.js';
import { api, queryString } from '@/lib/api.js';
import { useLiveOrder } from '@/lib/live.js';
import { toast } from '@/lib/toast.js';
import { formatGallons, formatMoney } from '@/shared/index.js';

export const useOrders = (params) =>
  useQuery({
    queryKey: ['orders', 'list', params],
    queryFn: () => api.page(`/orders${queryString(params)}`),
  });

/** Where to go for an active order, and what to call the button. */
export const nextStep = ({ id, status }) =>
  ({
    requested: { to: `/c/request?order=${id}`, label: 'View request' },
    accepted: { to: `/c/track?order=${id}`, label: 'Track tanker' },
    en_route: { to: `/c/track?order=${id}`, label: 'Track tanker' },
    delivered: { to: `/c/confirm?order=${id}`, label: 'Confirm delivery' },
  })[status];

export const NoOrder = ({ children = 'You have no order at the moment.' }) => (
  <Card>
    <EmptyState icon={Droplets} action={<ButtonLink to="/c/order">Order water</ButtonLink>}>
      {children}
    </EmptyState>
  </Card>
);

/** Finds the order in `?order=`, or else the newest one, and keeps it live. */
export function CurrentOrder({ children }) {
  const [params] = useSearchParams();
  const wanted = params.get('order');
  const latest = useQuery({
    queryKey: ['orders', 'list', { limit: 1 }],
    queryFn: () => api.page('/orders?limit=1'),
    enabled: !wanted,
  });
  const id = wanted ?? latest.data?.items[0]?.id;
  const order = useLiveOrder(id);
  if (!wanted && latest.data && !id) return <NoOrder />;
  if (!id) return <Loaded query={latest}>{() => null}</Loaded>;
  if (order.error?.code === 'NOT_FOUND') return <NoOrder>We could not find that order.</NoOrder>;
  return <Loaded query={order}>{children}</Loaded>;
}

const Row = ({ label, value, strong }) => (
  <div
    className={cx(
      'flex justify-between gap-4',
      strong ? 'mt-1 border-t border-line pt-2 pb-1 text-h3 font-bold' : 'py-1',
    )}
  >
    <dt>{label}</dt>
    <dd className="text-right">{value}</dd>
  </div>
);

/** Water, delivery share and total. Takes a quote or an order's `price`. */
export function PriceBreakdown({ price, gallons }) {
  return (
    <dl>
      <Row
        label={`${formatGallons(gallons)} × ${formatMoney(price.pricePer1000)} per 1,000`}
        value={formatMoney(price.subtotal)}
      />
      <Row
        label={price.savedVsSolo > 0 ? 'Your share of delivery' : 'Delivery'}
        value={formatMoney(price.deliveryShare)}
      />
      <Row label="Total" value={formatMoney(price.total)} strong />
    </dl>
  );
}

/** Asks before a change to the order, then shows the result. */
export function ConfirmDialog({ title, description, action, path, done, variant, onClose }) {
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

/** The cancel button with its question, while cancelling is still possible. */
export function CancelOrder({ order }) {
  const [asking, setAsking] = useState(false);
  if (!['requested', 'accepted'].includes(order.status)) return null;
  return (
    <div>
      <Button variant="destructive" block onClick={() => setAsking(true)}>
        {order.status === 'requested' ? 'Cancel request' : 'Cancel order'}
      </Button>
      <p className="mt-2 text-small text-slate-700">
        Free to cancel until the tanker is on the way.
      </p>
      {asking && (
        <ConfirmDialog
          title="Cancel this order?"
          description="Nothing is charged. Neighbours in the trip keep their price."
          action="Cancel my order"
          variant="destructive"
          path={`/orders/${order.id}/cancel`}
          done="Order cancelled"
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}

/** Main action, pinned to the bottom of the screen on phones. */
export const ActionBar = ({ children }) => (
  <div
    data-action-bar
    className="fixed inset-x-0 bottom-0 z-20 grid gap-2 border-t border-line bg-white p-4 md:static md:border-0 md:bg-transparent md:p-0"
  >
    {children}
  </div>
);
