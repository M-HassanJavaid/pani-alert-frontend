import { ArrowLeft } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import {
  BarChart,
  Button,
  ButtonLink,
  Card,
  ErrorBanner,
  Loaded,
  ProbabilityBar,
  Tile,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import {
  formatDate,
  formatGallons,
  formatHours,
  formatMoney,
  formatWeekday,
} from '@/shared/index.js';
import {
  RoughTag,
  describeCycle,
  useOwnerMutation,
  useOwnerQuery,
  useSendReminders,
  waiting,
} from './common.jsx';

const dayAndMonth = (at) => formatDate(at).replace(/^\w+ /, '');

function Actions({ customer }) {
  const remind = useSendReminders();
  const slot = customer.suggestedSlot;
  const offer = useOwnerMutation(
    () => api.post(`/owner/customers/${customer.homeId}/offer-slot`, { windowStart: slot.start }),
    {
      onSuccess: ({ sendAfter }) =>
        toast(new Date(sendAfter) > new Date() ? waiting(sendAfter) : 'Slot offered by email'),
    },
  );
  const blocked = customer.activeOrder
    ? 'This home already has an order.'
    : !customer.emailConsent && 'This home has opted out of reminders.';
  const reason = blocked || (customer.reminderSent && 'Already reminded for this refill.');
  return (
    <div className="mt-4 grid gap-3">
      <Button
        online
        busy={remind.isPending}
        disabled={Boolean(reason) || !customer.deliveries}
        onClick={() => remind.mutate([customer.homeId])}
      >
        Send reminder now
      </Button>
      {slot && (
        <Button
          variant="secondary"
          online
          busy={offer.isPending}
          disabled={Boolean(blocked)}
          onClick={() => offer.mutate()}
        >
          Offer {formatWeekday(slot.start)} {formatHours(slot.start, slot.end)} slot
        </Button>
      )}
      {reason && <p className="text-small text-slate-700">{reason}</p>}
      {offer.isError && <ErrorBanner error={offer.error} />}
    </div>
  );
}

function Details({ rows }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([term, value]) => (
        <div key={term} className="flex justify-between gap-3 py-2">
          <dt className="text-slate-700">{term}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const Customer = ({ customer: c }) => (
  <>
    <PageHeader
      title={c.home}
      detail={`${c.area}, tank of ${formatGallons(c.tankGallons)}`}
      action={
        <ButtonLink small variant="quiet" icon={ArrowLeft} to="/o/customers">
          All customers
        </ButtonLink>
      }
    />
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Tile
          label="Refills"
          value={describeCycle(c.cycleDays)}
          detail={c.rough && 'Rough estimate'}
        />
        <Tile
          label="Usual order"
          value={c.usualGallons ? formatGallons(c.usualGallons) : 'Not known yet'}
        />
        <Tile
          label="Use per day"
          value={c.gallonsPerDay ? formatGallons(c.gallonsPerDay) : 'Not known yet'}
        />
      </div>
      {c.probability != null && (
        <Card title="Chance of ordering in the next 24 hours" highlight>
          <div className="flex flex-wrap items-center gap-3">
            <ProbabilityBar percent={c.probability} />
            {c.rough && <RoughTag />}
          </div>
          <p className="mt-2">{c.reason}</p>
        </Card>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Last deliveries">
          {c.history.length ? (
            <BarChart
              label="Gallons in each delivery"
              bars={c.history
                .slice(-6)
                .map((h) => ({ key: h.at, label: dayAndMonth(h.at), value: h.gallons }))}
            />
          ) : (
            <p className="text-slate-700">No deliveries yet.</p>
          )}
        </Card>
        <Card title="Details">
          <Details
            rows={[
              ['Last delivery', c.lastDeliveryAt ? formatDate(c.lastDeliveryAt) : 'None yet'],
              ['Next refill, estimated', c.nextRefillAt ? formatDate(c.nextRefillAt) : 'Not known'],
              ['Deliveries from you', c.deliveries],
              [
                'Last payment',
                c.usualPayment ? `${formatMoney(c.usualPayment.amount)}, cash` : 'None yet',
              ],
            ]}
          />
          <Actions customer={c} />
        </Card>
      </div>
      <p className="text-small text-slate-700">
        You see only your own deliveries to this home. Other tanker owners cannot see them.
      </p>
    </div>
  </>
);

export function CustomerPage() {
  const { homeId } = useParams();
  const customer = useOwnerQuery(`/customers/${homeId}`);
  return <Loaded query={customer}>{(data) => <Customer customer={data} />}</Loaded>;
}
