import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  ChipGroup,
  ErrorBanner,
  Loaded,
  OptionRows,
  Skeleton,
} from '@/components/ui/index.js';
import { api, queryString } from '@/lib/api.js';
import { useMe } from '@/lib/hooks.js';
import { newKey } from '@/lib/ids.js';
import {
  ORDER_GALLONS,
  POOL_MAX_ORDER_GALLONS,
  canPool,
  formatDate,
  formatGallons,
  formatHours,
  formatMoney,
  formatWindow,
} from '@/shared/index.js';
import { ActionBar, PriceBreakdown } from './common.jsx';

const DEFAULT_GALLONS = 1000;

/** Why ordering is not possible right now, or null. */
function Blocked({ options }) {
  if (options.activeOrderId)
    return (
      <Banner
        title="You already have an active order"
        action={
          <ButtonLink small to={`/c/request?order=${options.activeOrderId}`}>
            View request
          </ButtonLink>
        }
      >
        You can order again once it is finished.
      </Banner>
    );
  if (!options.ownerName)
    return (
      <Banner variant="warning" title="No tanker owner serves your area yet">
        We will email you when one joins.
      </Banner>
    );
  if (!options.takingOrders)
    return <Banner variant="warning">{options.ownerName} is not taking requests right now.</Banner>;
  return null;
}

const useQuote = (input, enabled) =>
  useQuery({
    queryKey: ['quote', input],
    queryFn: () => api.post('/orders/quote', input),
    enabled,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

function Summary({ quote, gallons, mode }) {
  return (
    <>
      <PriceBreakdown price={quote} gallons={gallons} />
      {mode === 'pool' &&
        (quote.savedVsSolo > 0 ? (
          <p className="mt-2 font-semibold text-success-600">
            You save {formatMoney(quote.savedVsSolo)} by sharing.
          </p>
        ) : (
          <p className="mt-2 text-slate-700">
            You will be first in this trip. Your price drops when a neighbour joins.
          </p>
        ))}
      <p className="mt-2 text-small text-slate-500">
        Official KWSC rate for this water: {formatMoney(quote.officialRef)}
      </p>
      <p className="mt-2 font-medium">Pay cash on delivery</p>
    </>
  );
}

function OrderForm({ home, options, poolId, usualGallons }) {
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const joining = options.pool ?? null;
  const [gallons, setGallons] = useState(usualGallons);
  const [windowStart, setWindowStart] = useState(joining?.windowStart ?? options.windows[0].start);
  const [wantedMode, setMode] = useState('pool');
  const [notice, setNotice] = useState(null);
  const key = useRef(newKey());

  const possible = options.takingOrders && !options.activeOrderId;
  const base = { homeId: home.id, gallons, windowStart };
  const joinsChosen = joining && joining.windowStart === windowStart;
  const inputs = {
    solo: { ...base, mode: 'solo' },
    pool: { ...base, mode: 'pool', ...(joinsChosen && { poolId: joining.id }) },
  };
  const quotes = {
    solo: useQuote(inputs.solo, possible),
    pool: useQuote(inputs.pool, possible && canPool(gallons)),
  };
  // Overnight, neighbours would only hear about an early trip after it closed.
  const tooLate = quotes.pool.error?.code === 'ORDER_SHARE_TOO_LATE';
  const canShare = canPool(gallons) && !tooLate;
  const mode = canShare ? wantedMode : 'solo';
  const quote = quotes[mode];

  const place = useMutation({
    mutationFn: () =>
      api.post(
        '/orders',
        { ...inputs[mode], expectedTotal: quote.data.total },
        { 'idempotency-key': key.current },
      ),
    onSuccess: async (order) => {
      queryClient.setQueryData(['orders', order.id], order);
      await queryClient.invalidateQueries({ queryKey: ['orders', 'list'] });
      queryClient.removeQueries({ queryKey: ['order-options'] });
      navigate(`/c/request?order=${order.id}`);
    },
    onError: async (error) => {
      // A lost connection may still have placed the order, so only then keep the same key.
      if (error.code !== 'NETWORK') key.current = newKey();
      if (error.code === 'ORDER_PRICE_CHANGED') {
        await queryClient.invalidateQueries({ queryKey: ['quote'] });
        setNotice('Price updated. Please check the new total, then request again.');
      } else queryClient.invalidateQueries({ queryKey: ['order-options'] });
    },
  });
  const change = (set) => (value) => {
    set(value);
    setNotice(null);
    place.reset();
    key.current = newKey();
  };

  const modeOptions = [
    {
      value: 'pool',
      label: 'Join neighbours',
      disabled: !canShare,
      aside: canShare && quotes.pool.data && formatMoney(quotes.pool.data.total),
      detail: !canPool(gallons)
        ? `Only for ${formatGallons(POOL_MAX_ORDER_GALLONS)} or less, so everyone fits.`
        : tooLate
          ? 'Too late to tell neighbours about this time. Choose a later one to share.'
          : quotes.pool.data?.savedVsSolo > 0
            ? `Save ${formatMoney(quotes.pool.data.savedVsSolo)}. Others may still join.`
            : 'Start a shared trip. The price drops as neighbours join.',
    },
    {
      value: 'solo',
      label: 'Solo',
      aside: quotes.solo.data && formatMoney(quotes.solo.data.total),
      detail: 'A tanker just for you.',
    },
  ];
  const problem = place.error?.code === 'ORDER_PRICE_CHANGED' ? null : place.error;

  return (
    <div className="grid gap-4">
      <Blocked options={options} />
      {poolId && !joining && (
        <Banner variant="warning">
          That shared trip is no longer open. You can still order your own.
        </Banner>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="grid gap-4">
          <Card
            title="Deliver to"
            action={
              <ButtonLink small variant="secondary" to="/c/profile#address">
                Change<span className="sr-only"> address</span>
              </ButtonLink>
            }
          >
            <p className="font-semibold">{home.label}</p>
            <p className="text-slate-700">{home.area.name}</p>
          </Card>
          <Card title="How many gallons?">
            <ChipGroup
              label="Gallons"
              hideLabel
              value={gallons}
              onChange={change(setGallons)}
              options={ORDER_GALLONS.map((g) => ({
                value: g,
                label: formatGallons(g),
                disabled: options.capacityGallons !== null && g > options.capacityGallons,
              }))}
            />
          </Card>
          <Card title="When?">
            <OptionRows
              label="Delivery window"
              hideLabel
              value={windowStart}
              onChange={change(setWindowStart)}
              options={options.windows.map((w) => ({
                value: w.start,
                label: formatHours(w.start, w.end),
                aside: formatDate(w.start),
                detail:
                  joining?.windowStart === w.start
                    ? `Your neighbour's trip: ${formatGallons(joining.filledGallons)} of ${formatGallons(joining.capacityGallons)} filled`
                    : undefined,
              }))}
            />
          </Card>
          <Card title="How should it arrive?">
            <OptionRows
              label="Solo or shared"
              hideLabel
              columns
              value={mode}
              onChange={change(setMode)}
              options={modeOptions}
            />
          </Card>
        </div>
        <Card title="Order summary" className="lg:sticky lg:top-4">
          <p className="mb-2 text-slate-700">
            {formatWindow(windowStart, options.windows.find((w) => w.start === windowStart).end)}
            {options.ownerName && `, ${options.ownerName}`}
          </p>
          {quote.data ? (
            <Summary quote={quote.data} gallons={gallons} mode={mode} />
          ) : (
            possible && !quote.isError && <Skeleton className="h-28" />
          )}
          <div className="mt-4 grid gap-3">
            {quote.isError && (
              <ErrorBanner
                error={quote.error}
                onRetry={
                  joinsChosen
                    ? () => setParams({}, { replace: true })
                    : () => queryClient.invalidateQueries({ queryKey: ['quote'] })
                }
              />
            )}
            <ActionBar>
              {/* Inside the bar, so the answer shows where the button was pressed. */}
              {notice && <Banner variant="warning">{notice}</Banner>}
              {problem && <ErrorBanner error={problem} />}
              <Button
                block
                online
                busy={place.isPending}
                disabled={!possible || !quote.data || quote.isError || quote.isPlaceholderData}
                onClick={() => place.mutate()}
              >
                {place.isPending ? 'Sending…' : 'Request tanker'}
                {quote.data && !place.isPending && (
                  <span className="md:hidden"> · {formatMoney(quote.data.total)}</span>
                )}
              </Button>
            </ActionBar>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function OrderPage() {
  const { data: me } = useMe();
  const [params] = useSearchParams();
  const poolId = params.get('pool');
  const homeId = me.home.id;
  const options = useQuery({
    queryKey: ['order-options', homeId, poolId],
    queryFn: () => api.get(`/orders/options${queryString({ homeId, poolId })}`),
  });
  const wanted = Number(params.get('gallons'));
  return (
    <>
      <PageHeader
        title="Order water"
        detail="Tell us how much and when. You pay cash at your gate."
      />
      <Loaded query={options}>
        {(data) => (
          <OrderForm
            // Start again when the trip to join changes.
            key={poolId ?? 'new'}
            home={me.home}
            options={data}
            poolId={poolId}
            usualGallons={ORDER_GALLONS.includes(wanted) ? wanted : DEFAULT_GALLONS}
          />
        )}
      </Loaded>
    </>
  );
}
