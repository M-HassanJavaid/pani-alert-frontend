import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { toCsv } from '@/features/owner/EarningsPage.jsx';
import { useAuth } from '@/lib/auth.js';
import { mockApi, renderApp } from './render.jsx';

const id = (c) => c.repeat(24);
const me = (status = 'active') => ({
  id: id('1'),
  email: 'tanker@example.com',
  role: 'owner',
  name: null,
  owner: { id: id('2'), businessName: 'Al Madina', status },
});
const start = '2026-03-10T11:00:00.000Z';
const end = '2026-03-10T13:00:00.000Z';
const base = (status) => ({
  'GET /me': me(status),
  'GET /owner/badges': { requests: 1, alerts: 2 },
});
const stop = (status, extra = {}) => ({
  id: id('5'),
  sequence: 1,
  status,
  home: 'House 12, Lane 4',
  area: 'Block 5',
  landmark: 'Near the park',
  location: { lat: 24.92, lng: 67.09 },
  gallons: 1000,
  cashDue: 3440,
  distanceM: 300,
  skipReason: null,
  customer: { name: 'Ahmed', phone: '+923001234567' },
  ...extra,
});
const trip = (stopStatus, extra = {}) => ({
  id: id('4'),
  status: 'in_progress',
  windowStart: start,
  windowEnd: end,
  totalGallons: 1000,
  deliveredGallons: 0,
  earnings: 0,
  completedAt: null,
  abortReason: null,
  tankerStart: null,
  currentStopId: id('5'),
  stops: [stop(stopStatus)],
  ...extra,
});

beforeEach(() => useAuth.setState({ status: 'in', token: 't' }));

describe('owner setup (O1)', () => {
  it('sends an invited owner to setup and saves the tanker', async () => {
    let status = 'invited';
    const calls = mockApi({
      ...base(),
      'GET /me': () => me(status),
      'GET /owner/settings': { businessName: 'Al Madina', officialRate1000: 2100, areaIds: [] },
      'GET /areas': [{ id: id('a'), name: 'Block 5' }],
      'POST /owner/setup': () => {
        status = 'active';
        return {};
      },
    });
    const { user, router } = renderApp('/o/dash');
    await user.click(await screen.findByRole('button', { name: 'Finish setup' }));
    expect(await screen.findAllByText(/^(Enter|Choose|Pick)/)).not.toHaveLength(0);
    await user.type(screen.getByLabelText('Mobile number'), '0300-1234567');
    await user.click(screen.getByRole('radio', { name: '3,000 gal' }));
    await user.type(screen.getByLabelText('Vehicle number'), 'JZ-4821');
    await user.type(screen.getByLabelText('Water source'), 'NIPA hydrant');
    await user.click(screen.getByRole('button', { name: 'Block 5' }));
    await user.type(screen.getByLabelText('Price per 1,000 gallons (Rs)'), '3200');
    await user.type(screen.getByLabelText('Delivery charge per trip (Rs)'), '600');
    await user.click(screen.getByRole('button', { name: 'Finish setup' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/o/dash'));
    expect(calls.find((c) => c.key === 'POST /owner/setup').body).toMatchObject({
      capacityGallons: 3000,
      pricePer1000: 3200,
      deliveryCharge: 600,
      areaIds: [id('a')],
    });
  });
});

describe('requests (O3)', () => {
  const request = {
    id: id('3'),
    type: 'solo',
    area: 'Block 5',
    windowStart: start,
    windowEnd: end,
    filledGallons: 1000,
    capacityGallons: 3000,
    earnings: 3800,
    belowMinimum: true,
    respondBy: end,
    dueNearby: 0,
    stops: [{ id: id('6'), home: 'House 12, Lane 4', gallons: 1000, distanceM: 0 }],
  };
  const table = {
    ...base(),
    'GET /owner/requests': [request],
    'GET /owner/trips/active': { trip: null, later: [] },
  };

  it('asks before accepting a trip below the smallest size', async () => {
    const calls = mockApi({ ...table, [`POST /owner/pools/${request.id}/accept`]: {} });
    const { user, router } = renderApp('/o/requests');
    await user.click(await screen.findByRole('button', { name: 'Accept' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/This trip is 1,000 gal/)).toBeInTheDocument();
    expect(calls.some((c) => c.key.endsWith('/accept'))).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Accept anyway' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/o/trip'));
    expect(calls.find((c) => c.key.endsWith('/accept')).body).toEqual({ acceptBelowMinimum: true });
  });

  it('needs a reason to decline', async () => {
    const calls = mockApi({ ...table, [`POST /owner/pools/${request.id}/decline`]: {} });
    const { user } = renderApp('/o/requests');
    await user.click(await screen.findByRole('button', { name: 'Decline' }));
    await user.click(screen.getByRole('button', { name: 'Decline request' }));
    expect(screen.getByText('Choose a reason.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Vehicle problem' }));
    await user.click(screen.getByRole('button', { name: 'Decline request' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key.endsWith('/decline'))?.body).toEqual({
        reason: 'Vehicle problem',
      }),
    );
  });
});

describe('active trip (O4)', () => {
  it('walks a stop from arrival to the code and shows the summary', async () => {
    let now = trip('pending');
    const at = `/owner/trips/${now.id}/stops/${id('5')}`;
    const step = (next) => () => (now = trip(next));
    let tries = 0;
    mockApi({
      ...base(),
      'GET /owner/trips/active': () => ({
        trip: now.status === 'completed' ? null : now,
        later: [],
      }),
      [`POST ${at}/arrive`]: step('arrived'),
      [`POST ${at}/fill`]: step('filling'),
      [`POST ${at}/complete`]: () =>
        (tries += 1) === 1
          ? {
              status: 400,
              error: {
                code: 'TRIP_CODE_MISMATCH',
                message: 'That code does not match.',
                details: { attemptsLeft: 4 },
              },
            }
          : (now = trip('delivered', {
              status: 'completed',
              currentStopId: null,
              deliveredGallons: 1000,
              earnings: 3440,
            })),
    });
    const { user } = renderApp('/o/trip');
    expect(await screen.findByText(/collect Rs 3,440 in cash/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Call Ahmed/ })).toHaveAttribute(
      'href',
      'tel:+923001234567',
    );
    await user.click(screen.getByRole('button', { name: 'I have arrived' }));
    await user.click(await screen.findByRole('button', { name: 'Start filling' }));
    const code = await screen.findByLabelText('Delivery code from the customer');
    await user.type(code, '1111');
    await user.click(screen.getByRole('button', { name: 'Complete delivery' }));
    expect(await screen.findByText(/4 tries left/)).toBeInTheDocument();
    await user.clear(code);
    await user.type(code, '2222');
    await user.click(screen.getByRole('button', { name: 'Complete delivery' }));
    expect(await screen.findByText('Trip complete')).toBeInTheDocument();
    expect(screen.getByText('1,000 gal delivered, Rs 3,440 earned')).toBeInTheDocument();
  });
});

describe('due soon (O5)', () => {
  it('sends reminders only to homes that can get one', async () => {
    const home = (n, reminder) => ({
      homeId: id(n),
      home: `House ${n}`,
      area: { id: id('a'), name: 'Block 5' },
      cycleDays: 7,
      usualGallons: 1000,
      probability: 80,
      rough: false,
      reminder,
    });
    const calls = mockApi({
      ...base(),
      'GET /owner/due': {
        autoReminders: true,
        nextAutoAt: end,
        days: [{ key: '2026-03-10', date: start, count: 2 }],
        areas: [],
        homes: [home('7', 'not_sent'), home('8', 'opted_out')],
        preview: 'Assalam o alaikum Ahmed',
      },
      'POST /owner/reminders/send': { sent: 1, queuedUntil: null, results: [{ sent: true }] },
    });
    const { user } = renderApp('/o/due');
    expect(await screen.findByLabelText('Select House 8')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Select all' }));
    await user.click(screen.getByRole('button', { name: 'Send reminders to 1 selected' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'POST /owner/reminders/send')?.body).toEqual({
        homeIds: [id('7')],
      }),
    );
    expect(await screen.findByText('Reminder sent')).toBeInTheDocument();
  });
});

describe('earnings export (O9)', () => {
  it('writes safe CSV in Karachi time', () => {
    const csv = toCsv([
      { at: start, area: 'Block "5"', gallons: 2000, earned: 7000, flagged: true },
    ]);
    expect(csv.split('\r\n')[1]).toBe('"2026-03-10","4 pm","Block ""5""","2000","7000","Yes"');
  });
});
