import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Banner, Button, ButtonLink, Card, ErrorBanner, Loaded } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { useTitle } from '@/lib/hooks.js';
import { formatGallons, formatMoney, formatWindow } from '@/shared/index.js';
import { NotFound } from '../info/InfoPages.jsx';

const orderInstead = <ButtonLink to="/c/order">Order for another time</ButtonLink>;

const BadLink = () => (
  <Banner
    variant="warning"
    title="This link is not valid"
    action={<ButtonLink to="/">Go to Paani Alert</ButtonLink>}
  >
    It may be incomplete. Open it from the email again, or sign in and do it there.
  </Banner>
);

const Facts = ({ rows }) => (
  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
    {rows.map(([term, value]) => (
      <div key={term} className="contents">
        <dt className="text-slate-700">{term}</dt>
        <dd className="text-right font-semibold">{value}</dd>
      </div>
    ))}
  </dl>
);

/** Shows what the button in the email would book, and books it only when asked to. */
function OfferCard({ token, action }) {
  const preview = useQuery({
    queryKey: ['email-link', token],
    queryFn: () => api.post('/email/preview', { token }),
    staleTime: Infinity,
  });
  const book = useMutation({
    mutationFn: (expectedTotal) => api.post('/email/order', { token, action, expectedTotal }),
    // The price moved since the page opened, so show the new one before asking again.
    onError: (e) => e.code === 'ORDER_PRICE_CHANGED' && preview.refetch(),
  });
  if (book.data)
    return (
      <Banner
        variant="success"
        title={action === 'join' ? 'You joined the trip' : 'Your water is booked'}
        action={
          <ButtonLink to={`/c/request?order=${book.data.orderId}`}>View your request</ButtonLink>
        }
      >
        {formatGallons(book.data.gallons)},{' '}
        {formatWindow(book.data.windowStart, book.data.windowEnd)}. You pay{' '}
        {formatMoney(book.data.total)} in cash or less. We emailed you the delivery code.
      </Banner>
    );
  if (preview.error?.code === 'LINK_INVALID') return <BadLink />;
  return (
    <Loaded query={preview}>
      {({ state, offer, message }) => {
        if (state === 'used')
          return (
            <Banner
              title="You already used this link"
              action={<ButtonLink to="/c/orders">See my orders</ButtonLink>}
            >
              Your order is in place. There is nothing more to do.
            </Banner>
          );
        if (state !== 'open')
          return (
            <Banner
              variant="warning"
              title={state === 'expired' ? 'This offer has expired' : 'This cannot be booked now'}
              action={orderInstead}
            >
              {message}
            </Banner>
          );
        return (
          <Card title={action === 'join' ? 'Join this trip?' : 'Order this water?'}>
            <Facts
              rows={[
                ['Gallons', formatGallons(offer.gallons)],
                ['Delivery', formatWindow(offer.windowStart, offer.windowEnd)],
                ['Tanker', offer.ownerName],
                ['You pay in cash', formatMoney(offer.total)],
              ]}
            />
            <div className="mt-5 grid gap-3">
              {book.isError && <ErrorBanner error={book.error} />}
              <Button block online busy={book.isPending} onClick={() => book.mutate(offer.total)}>
                {action === 'join' ? 'Join the trip' : 'Place my order'}
              </Button>
              <ButtonLink variant="quiet" to="/c/order">
                Choose another time
              </ButtonLink>
            </div>
          </Card>
        );
      }}
    </Loaded>
  );
}

function StopCard({ token }) {
  const [on, setOn] = useState(null);
  const change = useMutation({
    mutationFn: (emailReminders) => api.post('/email/consent', { token, emailReminders }),
    onSuccess: (result) => setOn(result.emailReminders),
  });
  const title = {
    null: 'Stop reminder emails?',
    false: 'Reminder emails are off',
    true: 'Reminder emails are on again',
  }[on];
  if (change.error?.code === 'LINK_INVALID') return <BadLink />;
  return (
    <Card title={title}>
      <p role="status" className="mb-4 text-slate-700">
        {on === false
          ? 'You will get no more refill reminders or neighbour alerts.'
          : 'This covers refill reminders and neighbour alerts.'}{' '}
        You always get emails about your own orders.
      </p>
      <div className="grid gap-3">
        {change.isError && <ErrorBanner error={change.error} />}
        <Button
          block
          online
          variant={on === false ? 'secondary' : 'primary'}
          busy={change.isPending}
          onClick={() => change.mutate(on === false)}
        >
          {on === false ? 'Turn them on again' : 'Stop these emails'}
        </Button>
      </div>
    </Card>
  );
}

/** Where buttons in emails lead. Works without signing in. */
export function EmailLinkPage() {
  const { action } = useParams();
  const token = useLocation().hash.slice(1);
  useTitle('Link from your email');
  if (!['order', 'join', 'stop'].includes(action)) return <NotFound />;
  return (
    <div className="mx-auto w-full max-w-md py-6">
      <h1 className="sr-only">Link from your email</h1>
      {action === 'stop' ? (
        <StopCard token={token} />
      ) : (
        <OfferCard key={token} token={token} action={action} />
      )}
    </div>
  );
}
