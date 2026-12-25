import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAuth } from '@/lib/auth.js';
import { CUSTOMER, mockApi, renderApp } from './render.jsx';

const TOKEN = `${'d'.repeat(24)}.signature`;
const offer = {
  gallons: 1000,
  total: 3500,
  ownerName: 'Al-Noor Tankers',
  windowStart: '2027-01-06T13:00:00.000Z',
  windowEnd: '2027-01-06T15:00:00.000Z',
};
const signedOut = () => useAuth.setState({ status: 'out', token: null });

describe('buttons in emails', () => {
  it('shows the offer and joins only after a press, without signing in', async () => {
    signedOut();
    const calls = mockApi({
      'POST /email/preview': { state: 'open', offer },
      'POST /email/order': { orderId: 'o1', ...offer },
    });
    const { user } = renderApp(`/email/join#${TOKEN}`);
    expect(await screen.findByText('Wed 6 Jan, 6–8 pm')).toBeInTheDocument();
    expect(screen.getByText('Rs 3,500')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /email/order')).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Join the trip' }));
    expect(await screen.findByText('You joined the trip')).toBeInTheDocument();
    expect(calls.at(-1).body).toEqual({ token: TOKEN, action: 'join', expectedTotal: 3500 });
  });

  it.each([
    ['expired', undefined, 'This offer has expired'],
    ['used', undefined, 'You already used this link'],
    ['unavailable', 'That trip is full.', 'That trip is full.'],
  ])('explains an offer that is %s', async (state, message, text) => {
    signedOut();
    mockApi({ 'POST /email/preview': { state, message } });
    renderApp(`/email/order#${TOKEN}`);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('stops reminder emails and turns them on again', async () => {
    signedOut();
    mockApi({ 'POST /email/consent': ({ emailReminders }) => ({ emailReminders }) });
    const { user } = renderApp(`/email/stop#${TOKEN}`);
    await user.click(await screen.findByRole('button', { name: 'Stop these emails' }));
    expect(await screen.findByText('Reminder emails are off')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Turn them on again' }));
    expect(await screen.findByText('Reminder emails are on again')).toBeInTheDocument();
  });
});

describe('messages (C9)', () => {
  it('lists emails and books from a button', async () => {
    let used = false;
    const calls = mockApi({
      'GET /me': CUSTOMER,
      'GET /messages': () => [
        {
          id: 'm1',
          subject: 'Your neighbour ordered a tanker',
          body: 'Join with 1,000 gal.',
          at: '2027-01-06T06:00:00Z',
          orderId: null,
          buttons: used ? [] : [{ label: 'Join this trip', action: 'join' }],
        },
      ],
      'POST /messages/m1/act': () => {
        used = true;
        return { orderId: 'o1', ...offer };
      },
    });
    const { user } = renderApp('/c/messages');
    await user.click(await screen.findByRole('button', { name: 'Join this trip' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Join this trip' })).toBeNull(),
    );
    expect(calls.find((c) => c.key === 'POST /messages/m1/act').body).toEqual({ action: 'join' });
  });
});
