import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Phone, Truck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { PageHeader } from '@/app/Layout.jsx';
import { RouteMap } from '@/components/lazyMap.jsx';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  Icon,
  Input,
  Loaded,
  Stepper,
  Tag,
  cx,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { newKey } from '@/lib/ids.js';
import { toast } from '@/lib/toast.js';
import {
  ABORT_REASONS,
  CODE_LENGTH,
  SKIP_REASONS,
  completeStopSchema,
  formatGallons,
  formatMoney,
  formatPhone,
  formatWindow,
} from '@/shared/index.js';
import { ReasonDialog, useOwnerMutation, useOwnerQuery } from './common.jsx';

const STEPS = ['Arrived', 'Filling', 'Done'];
/** A step lights up once it has been reached, so nothing is lit on the way there. */
const STEP_OF = { pending: -1, arrived: 0, filling: 1 };
const DONE_TAG = {
  delivered: ['success', 'Delivered'],
  skipped: ['warning', 'Skipped'],
  failed_code: ['danger', 'Locked'],
};

function CodeForm({ tripId, path, onTrip, refetch }) {
  const form = useForm({ resolver: zodResolver(completeStopSchema), defaultValues: { code: '' } });
  // One key per code typed, so a retry after a lost answer cannot count twice.
  const [key, setKey] = useState(newKey);
  const complete = useOwnerMutation(
    (values) => api.post(`${path}/complete`, values, { 'idempotency-key': key }),
    {
      onSuccess: (trip) => {
        toast('Delivery complete');
        onTrip(trip);
      },
      onError: (e) => {
        if (e.code !== 'NETWORK') setKey(newKey());
        if (e.code !== 'TRIP_STOP_LOCKED') return form.setFocus('code');
        toast(e.message);
        refetch();
        // This may have been the last stop, which ends the trip.
        return api.get(`/owner/trips/${tripId}`).then(onTrip, () => {});
      },
    },
  );
  const mismatch = complete.error?.code === 'TRIP_CODE_MISMATCH' && complete.error;
  const left = mismatch && mismatch.details.attemptsLeft;
  return (
    <form noValidate className="grid gap-3" onSubmit={form.handleSubmit((v) => complete.mutate(v))}>
      <Input
        label="Delivery code from the customer"
        inputMode="numeric"
        autoComplete="off"
        maxLength={CODE_LENGTH}
        inputClassName="font-mono text-h2 tracking-[0.3em]"
        error={
          form.formState.errors.code?.message ??
          (mismatch
            ? `${mismatch.message} ${left} ${left === 1 ? 'try' : 'tries'} left.`
            : undefined)
        }
        {...form.register('code')}
      />
      {complete.isError && !mismatch && <ErrorBanner error={complete.error} />}
      <Button type="submit" block online busy={complete.isPending}>
        Complete delivery
      </Button>
    </form>
  );
}

function CurrentStop({ trip, stop, onTrip, refetch }) {
  const [skipping, setSkipping] = useState(false);
  const path = `/owner/trips/${trip.id}/stops/${stop.id}`;
  const move = useOwnerMutation((step) => api.post(`${path}/${step}`), { onSuccess: onTrip });
  return (
    <Card title={`Stop ${stop.sequence}: ${stop.home}`} highlight className="grid gap-4">
      <div>
        <p>
          {stop.area}
          {stop.landmark && `, ${stop.landmark}`}
        </p>
        <p className="font-semibold">
          {formatGallons(stop.gallons)}, collect {formatMoney(stop.cashDue)} in cash
        </p>
      </div>
      {stop.customer && (
        <a
          href={`tel:${stop.customer.phone}`}
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-tide-600 underline"
        >
          <Icon as={Phone} />
          Call {stop.customer.name ?? 'the customer'}, {formatPhone(stop.customer.phone)}
        </a>
      )}
      <Stepper label="Progress at this stop" steps={STEPS} current={STEP_OF[stop.status]} />
      {move.isError && <ErrorBanner error={move.error} />}
      {stop.status === 'pending' && (
        <Button block online busy={move.isPending} onClick={() => move.mutate('arrive')}>
          I have arrived
        </Button>
      )}
      {stop.status === 'arrived' && (
        <Button block online busy={move.isPending} onClick={() => move.mutate('fill')}>
          Start filling
        </Button>
      )}
      {stop.status === 'filling' && (
        <CodeForm tripId={trip.id} path={path} onTrip={onTrip} refetch={refetch} />
      )}
      <Button variant="quiet" onClick={() => setSkipping(true)}>
        Skip this stop
      </Button>
      {skipping && (
        <ReasonDialog
          title="Skip this stop?"
          description="We tell the customer why. Nothing is charged."
          reasons={SKIP_REASONS}
          action="Skip stop"
          path={`${path}/skip`}
          done="Stop skipped"
          onDone={onTrip}
          onClose={() => setSkipping(false)}
        />
      )}
    </Card>
  );
}

const SupportLink = ({ phone }) => (
  <a className="font-semibold text-tide-600 underline" href={`tel:${phone.replace(/\D/g, '')}`}>
    {phone}
  </a>
);

function OtherStop({ stop, supportPhone }) {
  const done = DONE_TAG[stop.status];
  return (
    <div
      className={cx(
        'rounded-card border p-4',
        done ? 'border-line bg-slate-100' : 'border-dashed border-slate-300 bg-white',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-body font-semibold">
          {stop.status === 'delivered' && <Icon as={Check} className="text-success-600" />}
          Stop {stop.sequence}: {stop.home}
        </h3>
        {done ? <Tag variant={done[0]}>{done[1]}</Tag> : <Tag>Next</Tag>}
      </div>
      <p className="text-slate-700">
        {formatGallons(stop.gallons)}, {formatMoney(stop.cashDue)}
        {stop.skipReason && `. ${stop.skipReason}`}
      </p>
      {stop.status === 'failed_code' && (
        <p className="mt-1 text-slate-700">
          Five wrong codes were entered. Call support on <SupportLink phone={supportPhone} /> to
          settle this stop.
        </p>
      )}
    </div>
  );
}

/** Leaving longer than this before the window gets a question first. */
const EARLY_MS = 60 * 60_000;

function StartCard({ trip, onTrip }) {
  const [asking, setAsking] = useState(false);
  const start = useOwnerMutation(() => api.post(`/owner/trips/${trip.id}/start`), {
    onSuccess: onTrip,
  });
  return (
    <Card title="Ready to go?" highlight className="grid gap-3">
      <p>
        {formatWindow(trip.windowStart, trip.windowEnd)}. Fill {formatGallons(trip.totalGallons)}{' '}
        before you leave.
      </p>
      {start.isError && <ErrorBanner error={start.error} />}
      <Button
        block
        online
        icon={Truck}
        busy={start.isPending}
        onClick={() =>
          new Date(trip.windowStart) - Date.now() > EARLY_MS ? setAsking(true) : start.mutate()
        }
      >
        Start trip
      </Button>
      {asking && (
        <Dialog
          open
          onClose={() => setAsking(false)}
          title="Start this trip early?"
          description={`Customers expect you ${formatWindow(trip.windowStart, trip.windowEnd)}. Starting tells them you are on the way, and they can no longer cancel.`}
        >
          <div className="grid gap-3">
            <Button
              online
              onClick={() => {
                setAsking(false);
                start.mutate();
              }}
            >
              Start now
            </Button>
            <Button variant="quiet" onClick={() => setAsking(false)}>
              Wait
            </Button>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

const ENDED = { completed: 'Trip complete', aborted: 'Trip stopped' };

const Finished = ({ trip, onClose }) => (
  <Card title={ENDED[trip.status]} highlight>
    {trip.stops
      .filter((s) => s.status === 'failed_code')
      .map((s) => (
        <div key={s.id} className="mb-4">
          <Banner variant="warning" title={`Stop ${s.sequence}, ${s.home}, is locked`}>
            Five wrong codes were entered, so {formatGallons(s.gallons)} and{' '}
            {formatMoney(s.cashDue)} are not counted yet. Call support on{' '}
            <SupportLink phone={trip.supportPhone} /> and we will settle it with you and the
            customer.
          </Banner>
        </div>
      ))}
    <p className="mb-1 text-h3 font-semibold">
      {formatGallons(trip.deliveredGallons)} delivered, {formatMoney(trip.earnings)} earned
    </p>
    {trip.abortReason && <p className="text-slate-700">{trip.abortReason}</p>}
    <div className="mt-4 flex flex-wrap gap-2">
      <ButtonLink to="/o/dash">Back to dashboard</ButtonLink>
      <Button variant="quiet" onClick={onClose}>
        See my next trip
      </Button>
    </div>
  </Card>
);

function Trip({ trip, onTrip, refetch }) {
  const [stopping, setStopping] = useState(false);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="grid gap-3">
        {trip.status === 'scheduled' && <StartCard trip={trip} onTrip={onTrip} />}
        {trip.stops.map((stop) =>
          stop.id === trip.currentStopId ? (
            <CurrentStop key={`${stop.id}-${stop.status}`} {...{ trip, stop, onTrip, refetch }} />
          ) : (
            <OtherStop key={stop.id} stop={stop} supportPhone={trip.supportPhone} />
          ),
        )}
      </div>
      <div className="grid gap-4">
        <RouteMap
          label="Map of the route"
          start={trip.tankerStart}
          stops={trip.stops.map((s) => ({ ...s.location, label: s.home }))}
          height="h-96"
        />
        <Banner title="Ask for the code when filling is finished">
          The customer has a {CODE_LENGTH}-digit code. It proves the delivery and protects you both.
        </Banner>
        <Button variant="destructive" onClick={() => setStopping(true)}>
          Stop the whole trip
        </Button>
      </div>
      {stopping && (
        <ReasonDialog
          title="Stop the whole trip?"
          description="We tell every customer who is still waiting, and they can order again."
          reasons={ABORT_REASONS}
          action="Stop trip"
          path={`/owner/trips/${trip.id}/abort`}
          done="Trip stopped"
          onDone={onTrip}
          onClose={() => setStopping(false)}
        />
      )}
    </div>
  );
}

export function TripPage() {
  const active = useOwnerQuery('/trips/active', { refetchInterval: 15_000 });
  // A finished trip leaves the active list, so keep the last answer to show the summary.
  const [ended, setEnded] = useState(null);
  const onTrip = (trip) => {
    if (Object.hasOwn(ENDED, trip.status)) setEnded(trip);
  };
  return (
    <>
      <PageHeader title="Active trip" />
      {ended ? (
        <Finished trip={ended} onClose={() => setEnded(null)} />
      ) : (
        <Loaded query={active}>
          {({ trip }) =>
            trip ? (
              <Trip key={trip.id} trip={trip} onTrip={onTrip} refetch={active.refetch} />
            ) : (
              <Card>
                <EmptyState
                  icon={Truck}
                  action={<ButtonLink to="/o/requests">See requests</ButtonLink>}
                >
                  No trip yet. Accept a request to plan one.
                </EmptyState>
              </Card>
            )
          }
        </Loaded>
      )}
    </>
  );
}
