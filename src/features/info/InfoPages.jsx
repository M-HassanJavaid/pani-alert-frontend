import { MapPinOff } from 'lucide-react';
import { ButtonLink, Card, EmptyState } from '@/components/ui/index.js';
import { PageHeader } from '@/app/Layout.jsx';

const phone = import.meta.env.VITE_SUPPORT_PHONE || '021-0000000';

export const Help = () => (
  <>
    <PageHeader title="Help and contact" />
    <Card>
      <p>
        Call us on{' '}
        <a
          className="font-semibold text-tide-600 underline"
          href={`tel:${phone.replace(/\D/g, '')}`}
        >
          {phone}
        </a>
        . If less water arrived than you ordered, tell us on the Confirm delivery page and we will
        look into it.
      </p>
    </Card>
  </>
);

export const Terms = () => (
  <>
    <PageHeader title="Terms" />
    <Card>
      <p>
        You order water from an independent tanker owner and pay the driver in cash. The price you
        see when you order is the most you pay. You can cancel free of charge until the tanker is on
        the way.
      </p>
    </Card>
  </>
);

export const Privacy = () => (
  <>
    <PageHeader title="Privacy" />
    <Card>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          We keep your email address, phone number, name, address, map pin, tank size and order
          history.
        </li>
        <li>
          Neighbours who share a trip see your house number and lane, never your name, email address
          or phone number.
        </li>
        <li>A tanker owner sees your phone number only after accepting your order.</li>
        <li>Reminders and neighbour alerts are optional. Each one has a link that stops them.</li>
      </ul>
    </Card>
  </>
);

export const NotFound = () => (
  <>
    <h1 className="sr-only">Page not found</h1>
    <EmptyState icon={MapPinOff} action={<ButtonLink to="/">Go home</ButtonLink>}>
      We could not find that page.
    </EmptyState>
  </>
);
