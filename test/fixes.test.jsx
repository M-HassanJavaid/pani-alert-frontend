import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAuth } from '@/lib/auth.js';
import { CUSTOMER, HOME, mockApi, renderApp } from './render.jsx';

/** Page behaviour that was wrong when the site was tested in a browser. */
const id = (c) => c.repeat(24);
const hours = (n) => new Date(Date.now() + n * 3_600_000).toISOString();
const OWNER = {
  id: id('1'),
  email: 'tanker@example.com',
  role: 'owner',
  name: null,
  owner: { id: id('2'), businessName: 'Al Madina', status: 'active' },
};
const ADMIN = { id: id('3'), email: 'admin@example.com', role: 'admin', name: null };
const ORDER = {
  id: id('4'),
  number: 'PA-26-000001',
  status: 'requested',
  mode: 'pool',
  gallons: 1000,
  deliveredGallons: null,
  amount: 3800,
  stopLocked: false,
  windowStart: hours(5),
  windowEnd: hours(7),
  home: { label: HOME.label, location: HOME.location },
  price: {
    pricePer1000: 3200,
    subtotal: 3200,
    deliveryShare: 600,
    total: 3800,
    savedVsSolo: 0,
    soloTotal: 3800,
  },
  reason: null,
  pool: {
    id: id('5'),
    private: false,
    open: true,
    cutoffAt: hours(3),
    capacityGallons: 3000,
    members: [{ label: HOME.label, gallons: 1000, total: 3800, isYou: true }],
  },
  alerts: [],
  alertsReady: true,
  owner: { businessName: 'Al Madina', rating: null, ratingCount: 0, verified: false },
  tracking: null,
  deliveryCode: null,
};
const customerWith = (order) => ({
  'GET /me': CUSTOMER,
  [`GET /orders/${ORDER.id}`]: { ...ORDER, ...order },
});
const at = (page) => `/c/${page}?order=${ORDER.id}`;

describe('signing in', () => {
  it('puts the form first and tells tanker owners what to do', async () => {
    useAuth.setState({ status: 'out', token: null });
    mockApi({});
    renderApp('/c/login');
    expect(await screen.findByRole('link', { name: 'ask us to add you' })).toHaveAttribute(
      'href',
      '/help',
    );
    expect(document.title).toBe('Sign in | Paani Alert');
  });

  it('lets someone leave before they have an address', async () => {
    mockApi({ 'GET /me': { ...CUSTOMER, home: null }, 'GET /areas': [], 'POST /auth/logout': {} });
    const { user, router } = renderApp('/c/address');
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/c/login'));
  });
});

describe('ordering', () => {
  it('falls back to solo when neighbours could not be told in time', async () => {
    const quote = {
      ...ORDER.price,
      officialRef: 1560,
      ownerName: 'Al Madina',
      windowStart: ORDER.windowStart,
      windowEnd: ORDER.windowEnd,
    };
    let finish;
    const calls = mockApi({
      ...customerWith(),
      'GET /orders/options': {
        windows: [{ start: ORDER.windowStart, end: ORDER.windowEnd }],
        ownerName: 'Al Madina',
        takingOrders: true,
        capacityGallons: 3000,
        activeOrderId: null,
      },
      'POST /orders/quote': ({ mode }) =>
        mode === 'pool'
          ? { status: 409, error: { code: 'ORDER_SHARE_TOO_LATE', message: 'x' } }
          : quote,
      'POST /orders': () => new Promise((resolve) => (finish = () => resolve(ORDER))),
    });
    const { user, router } = renderApp('/c/order');
    expect(await screen.findByText(/Too late to tell neighbours/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Join neighbours/ })).toBeDisabled();
    const button = screen.getByRole('button', { name: /Request tanker/ });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(await screen.findByRole('button', { name: 'Sending…' })).toBeDisabled();
    finish();
    await waitFor(() => expect(router.state.location.pathname).toBe('/c/request'));
    expect(calls.find((c) => c.key === 'POST /orders').body.mode).toBe('solo');
  });

  it('says truthfully who has been told', async () => {
    const alerts = [
      { label: 'House 1, Lane 4', status: 'sent', joinedGallons: null },
      { label: 'House 2, Lane 4', status: 'queued', joinedGallons: null },
      { label: 'House 3, Lane 4', status: 'queued', joinedGallons: null },
    ];
    mockApi(customerWith({ alerts }));
    const { user } = renderApp(at('request'));
    expect(
      await screen.findByText('We told 1 home within 500 m, and will email 2 more at 8 am.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Switch to solo' }));
    expect(await screen.findByText(/You still pay Rs 3,800/)).toBeInTheDocument();
  });

  it('can be cancelled from the tracking page until the tanker leaves', async () => {
    const calls = mockApi({
      ...customerWith({ status: 'accepted', deliveryCode: '1234' }),
      [`POST /orders/${ORDER.id}/cancel`]: { ...ORDER, status: 'cancelled' },
      'GET /orders': { items: [], meta: { page: 1, limit: 1, total: 0 } },
    });
    const { user } = renderApp(at('track'));
    await user.click(await screen.findByRole('button', { name: 'Cancel order' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel my order' }));
    await waitFor(() => expect(calls.some((c) => c.key.endsWith('/cancel'))).toBe(true));
  });

  it('waits for a number before showing what to pay, and clears a corrected mistake', async () => {
    mockApi({
      ...customerWith({ status: 'delivered' }),
      [`POST /orders/${ORDER.id}/confirm`]: {
        status: 422,
        error: {
          code: 'VALIDATION',
          message: 'Enter fewer gallons than you ordered.',
          details: { fields: { receivedGallons: 'Enter fewer gallons than you ordered.' } },
        },
      },
    });
    const { user } = renderApp(at('confirm'));
    await user.click(await screen.findByRole('radio', { name: 'Less than ordered' }));
    expect(screen.getByText('Enter the gallons first')).toBeInTheDocument();
    const input = screen.getAllByLabelText('Gallons received').at(-1);
    await user.type(input, '1200');
    await user.click(screen.getByRole('button', { name: 'Confirm delivery' }));
    expect(await screen.findAllByText('Enter fewer gallons than you ordered.')).not.toHaveLength(0);
    await user.clear(input);
    await user.type(input, '500');
    await waitFor(() =>
      expect(screen.queryByText('Enter fewer gallons than you ordered.')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Rs 1,900')).toBeInTheDocument();
  });

  it('explains a damaged email link and offers a way home', async () => {
    mockApi({
      'POST /email/preview': {
        status: 404,
        error: { code: 'LINK_INVALID', message: 'This link is not valid.' },
      },
    });
    renderApp('/email/order#broken');
    expect(await screen.findByText('This link is not valid')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Paani Alert' })).toHaveAttribute('href', '/');
  });
});

describe('driving', () => {
  const stop = {
    id: id('6'),
    sequence: 1,
    home: HOME.label,
    area: 'Block 5',
    landmark: null,
    location: HOME.location,
    gallons: 1000,
    cashDue: 3800,
    distanceM: 0,
    skipReason: null,
    customer: { name: 'Ahmed', phone: '+923001234567' },
  };
  const trip = {
    id: id('7'),
    windowStart: hours(5),
    windowEnd: hours(7),
    totalGallons: 1000,
    deliveredGallons: 0,
    earnings: 0,
    abortReason: null,
    tankerStart: null,
    supportPhone: '021-1112223',
  };
  const table = { 'GET /me': OWNER, 'GET /owner/badges': { requests: 0, alerts: 0 } };

  it('asks before leaving hours early', async () => {
    const scheduled = {
      ...trip,
      status: 'scheduled',
      currentStopId: null,
      stops: [{ ...stop, status: 'pending' }],
    };
    const calls = mockApi({
      ...table,
      'GET /owner/trips/active': { trip: scheduled, later: [] },
      [`POST /owner/trips/${trip.id}/start`]: scheduled,
    });
    const { user } = renderApp('/o/trip');
    await user.click(await screen.findByRole('button', { name: 'Start trip' }));
    const dialog = await screen.findByRole('dialog');
    expect(calls.some((c) => c.key.endsWith('/start'))).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Start now' }));
    await waitFor(() => expect(calls.some((c) => c.key.endsWith('/start'))).toBe(true));
  });

  it('says why nothing was counted when the last stop is locked', async () => {
    const path = `/owner/trips/${trip.id}`;
    const filling = { ...stop, status: 'filling' };
    mockApi({
      ...table,
      'GET /owner/trips/active': {
        trip: { ...trip, status: 'in_progress', currentStopId: stop.id, stops: [filling] },
        later: [],
      },
      [`GET ${path}`]: {
        ...trip,
        status: 'completed',
        currentStopId: null,
        stops: [{ ...stop, status: 'failed_code' }],
      },
      [`POST ${path}/stops/${stop.id}/complete`]: {
        status: 423,
        error: { code: 'TRIP_STOP_LOCKED', message: 'Too many wrong codes.' },
      },
    });
    const { user } = renderApp('/o/trip');
    await user.type(await screen.findByLabelText('Delivery code from the customer'), '0000');
    const steps = screen.getByRole('list', { name: 'Progress at this stop' });
    expect(within(steps).getByText('Filling').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await user.click(screen.getByRole('button', { name: 'Complete delivery' }));
    expect(await screen.findByText(/is locked$/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '021-1112223' })).toBeInTheDocument();
  });
});

describe('support', () => {
  it('asks before turning a customer into an owner', async () => {
    const calls = mockApi({
      'GET /me': ADMIN,
      'GET /admin/owners': [],
      'POST /admin/owners/invite': ({ convertCustomer }) =>
        convertCustomer ? {} : { status: 409, error: { code: 'OWNER_IS_CUSTOMER', message: 'x' } },
    });
    const { user } = renderApp('/admin/owners');
    await user.click(await screen.findByRole('button', { name: 'Add an owner' }));
    await user.type(screen.getByLabelText('Business name'), 'Star Water');
    await user.type(screen.getByLabelText('Email address'), 'Bilal@Example.com');
    await user.click(screen.getByRole('button', { name: 'Add owner' }));
    await user.click(await screen.findByRole('button', { name: 'Make them an owner' }));
    await waitFor(() => expect(calls.filter((c) => c.key.startsWith('POST'))).toHaveLength(2));
    expect(calls.findLast((c) => c.key.startsWith('POST')).body).toMatchObject({
      email: 'bilal@example.com',
      convertCustomer: true,
    });
  });

  it('shows who is waiting for a new area', async () => {
    const waiting = {
      id: 'w1',
      areaName: 'Block 11',
      email: 'sara@example.com',
      location: { lat: 24.95, lng: 67.1 },
      createdAt: hours(-1),
    };
    mockApi({
      'GET /me': ADMIN,
      'GET /admin/areas': [],
      'GET /admin/waitlist': { items: [waiting], meta: { page: 1, limit: 25, total: 1 } },
    });
    renderApp('/admin/areas');
    expect(await screen.findByText('Block 11')).toBeInTheDocument();
  });
});
