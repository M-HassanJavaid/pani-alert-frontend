import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import { RouteMap } from '@/components/lazyMap.jsx';
import {
  Banner,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  Loaded,
  PoolBar,
  Table,
  Tag,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import {
  DECLINE_REASONS,
  formatGallons,
  formatMoney,
  formatTime,
  formatWindow,
} from '@/shared/index.js';
import { ReasonDialog, useOwnerMutation, useOwnerQuery } from './common.jsx';

export const formatDistance = (metres) =>
  metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`;

const stopColumns = [
  { key: 'home', label: 'Home' },
  { key: 'distanceM', label: 'From the last stop', render: (s) => formatDistance(s.distanceM) },
  { key: 'gallons', label: 'Gallons', render: (s) => formatGallons(s.gallons) },
  { key: 'phone', label: 'Phone' },
];

const deadline = (r) =>
  r.respondBy
    ? `Answer by ${formatTime(r.respondBy)}`
    : `Neighbours can join until ${formatTime(r.cutoffAt)}`;

/** Errors that are really questions, and the dialog that asks each one. */
const QUESTIONS = { TRIP_BELOW_MINIMUM: 'below', TRIP_SAME_WINDOW: 'window' };

/** Accept and Decline, with a second question for small trips and for two trips at one time. */
function Answer({ request, small }) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(null);
  // The API asks one question at a time, so earlier yes answers are sent along with the next.
  const accept = useOwnerMutation(
    (answers) => api.post(`/owner/pools/${request.id}/accept`, answers),
    {
      onSuccess: () => {
        toast('Trip accepted. Customers have been told.');
        navigate('/o/trip');
      },
      onError: (e) => QUESTIONS[e.code] && setAsking(QUESTIONS[e.code]),
    },
  );
  const failed = accept.isError && !QUESTIONS[accept.error.code];
  const yes = (answer) => {
    setAsking(null);
    accept.mutate({ ...accept.variables, ...answer });
  };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          small={small}
          online
          busy={accept.isPending}
          onClick={() => (request.belowMinimum ? setAsking('below') : accept.mutate({}))}
        >
          {small ? 'Accept' : 'Accept trip'}
        </Button>
        <Button small={small} variant="destructive" online onClick={() => setAsking('decline')}>
          Decline
        </Button>
      </div>
      {failed && (
        <div className="mt-3">
          <ErrorBanner error={accept.error} />
        </div>
      )}
      {asking === 'below' && (
        <Dialog
          open
          onClose={() => setAsking(null)}
          title="Below your smallest trip size"
          description={`This trip is ${formatGallons(request.filledGallons)}. Accept anyway?`}
        >
          <div className="grid gap-3">
            <Button online onClick={() => yes({ acceptBelowMinimum: true })}>
              Accept anyway
            </Button>
            <Button variant="quiet" onClick={() => setAsking(null)}>
              Go back
            </Button>
          </div>
        </Dialog>
      )}
      {asking === 'window' && (
        <Dialog
          open
          onClose={() => setAsking(null)}
          title="You already have a trip at this time"
          description={`You have accepted another trip for ${formatWindow(request.windowStart, request.windowEnd)}. You can only drive one at a time.`}
        >
          <div className="grid gap-3">
            <Button online onClick={() => yes({ acceptSameWindow: true })}>
              Accept this one too
            </Button>
            <Button variant="quiet" onClick={() => setAsking(null)}>
              Go back
            </Button>
          </div>
        </Dialog>
      )}
      {asking === 'decline' && (
        <ReasonDialog
          title="Decline this request?"
          description="We tell every customer on this trip. Nothing is charged."
          reasons={DECLINE_REASONS}
          action="Decline request"
          path={`/owner/pools/${request.id}/decline`}
          done="Request declined"
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}

function PoolCard({ request }) {
  const spare = request.capacityGallons - request.filledGallons;
  return (
    <Card
      title={`${request.area}, ${formatWindow(request.windowStart, request.windowEnd)}`}
      action={<Tag variant="info">{deadline(request)}</Tag>}
      highlight
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <p className="text-h3 font-semibold">
            {request.stops.length} {request.stops.length === 1 ? 'stop' : 'stops'},{' '}
            {formatMoney(request.earnings)}
          </p>
          <Table caption="Stops on this trip" columns={stopColumns} rows={request.stops} />
          <div>
            <PoolBar members={request.stops} capacity={request.capacityGallons} />
            {spare > 0 && (
              <p className="text-small text-slate-700">Room for {formatGallons(spare)} more.</p>
            )}
          </div>
          {request.dueNearby > 0 && (
            <Banner>
              {request.dueNearby === 1 ? '1 home' : `${request.dueNearby} homes`} nearby should run
              low today.
            </Banner>
          )}
          <Answer request={request} />
        </div>
        <RouteMap
          label="Map of the route"
          start={request.tankerStart}
          stops={request.stops.map((s) => ({ ...s.location, label: s.home }))}
          height="h-80"
        />
      </div>
    </Card>
  );
}

const soloColumns = [
  { key: 'home', label: 'Home', render: (r) => r.stops[0].home },
  { key: 'area', label: 'Area' },
  { key: 'gallons', label: 'Gallons', render: (r) => formatGallons(r.filledGallons) },
  { key: 'when', label: 'When', render: (r) => formatWindow(r.windowStart, r.windowEnd) },
  { key: 'earnings', label: 'You earn', render: (r) => formatMoney(r.earnings) },
  { key: 'respondBy', label: 'Answer', render: deadline },
  {
    key: 'actions',
    label: 'Accept or decline',
    hideLabel: true,
    render: (r) => <Answer request={r} small />,
  },
];

const scheduleColumns = [
  { key: 'when', label: 'When', render: (t) => formatWindow(t.windowStart, t.windowEnd) },
  { key: 'gallons', label: 'Gallons', render: (t) => formatGallons(t.totalGallons) },
];

function Scheduled() {
  const active = useOwnerQuery('/trips/active');
  if (!active.data) return null;
  const { trip, later } = active.data;
  const scheduled = [...(trip?.status === 'scheduled' ? [trip] : []), ...later];
  if (!scheduled.length) return null;
  return (
    <Card title="Scheduled for later">
      <Table caption="Accepted trips" columns={scheduleColumns} rows={scheduled} />
    </Card>
  );
}

export function RequestsPage() {
  const requests = useOwnerQuery('/requests', { refetchInterval: 15_000 });
  return (
    <>
      <PageHeader
        title="Requests"
        detail="Customers wait for your answer. Requests you do not answer in time expire."
      />
      <Loaded query={requests}>
        {(list) => {
          const shared = list.filter((r) => r.type === 'pool');
          const solo = list.filter((r) => r.type === 'solo');
          return (
            <div className="grid gap-4">
              {!list.length && (
                <Card>
                  <EmptyState icon={Inbox}>
                    No requests right now. We email you when one arrives.
                  </EmptyState>
                </Card>
              )}
              {shared.map((r) => (
                <PoolCard key={r.id} request={r} />
              ))}
              {solo.length > 0 && (
                <Card title="Solo requests">
                  <Table caption="Solo requests" columns={soloColumns} rows={solo} />
                </Card>
              )}
              <Scheduled />
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
