import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseCorners } from '@/features/admin/AreasPage.jsx';
import { useAuth } from '@/lib/auth.js';
import { CUSTOMER, mockApi, renderApp } from './render.jsx';

const ADMIN = { id: '1'.repeat(24), email: 'admin@example.com', role: 'admin', name: null };
const meta = { page: 1, limit: 20, total: 1 };
const at = '2026-03-10T11:00:00.000Z';

beforeEach(() => useAuth.setState({ status: 'in', token: 't' }));

describe('admin console', () => {
  it('keeps customers out', async () => {
    mockApi({ 'GET /me': CUSTOMER });
    const { router } = renderApp('/admin/orders');
    await waitFor(() => expect(router.state.location.pathname).toBe('/c/home'));
  });

  it('searches orders and shows the timeline', async () => {
    const order = {
      id: 'o1',
      number: 'PA-1001',
      status: 'delivered',
      mode: 'pool',
      gallons: 1000,
      amount: 3440,
      windowStart: at,
      windowEnd: at,
      home: 'House 12, Lane 4',
      area: 'Block 5',
      ownerName: 'Al Madina',
      customer: { id: 'u1', name: 'Ahmed', email: 'a@example.com', phone: null, status: 'active' },
      reason: null,
      timeline: [{ status: 'requested', at, by: 'customer' }],
    };
    const calls = mockApi({ 'GET /me': ADMIN, 'GET /admin/orders': { items: [order], meta } });
    const { user } = renderApp('/admin/orders');
    await user.type(await screen.findByLabelText('Search orders'), 'PA-1001');
    await waitFor(() => expect(calls.some((c) => c.query.includes('q=PA-1001'))).toBe(true));
    await user.click(await screen.findByRole('button', { name: 'PA-1001' }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('Request sent')).toBeInTheDocument();
    expect(within(drawer).getByText(/by customer/)).toBeInTheDocument();
  });

  it('closes a dispute with a note', async () => {
    const dispute = {
      id: 'd1',
      status: 'open',
      reason: 'short',
      needsOutcome: false,
      orderNumber: 'PA-1001',
      home: 'House 12, Lane 4',
      ownerName: 'Al Madina',
      customerPhone: null,
      customerClaims: 1,
      orderedGallons: 1000,
      claimedGallons: 700,
      note: null,
      resolution: null,
      createdAt: at,
    };
    const calls = mockApi({
      'GET /me': ADMIN,
      'GET /admin/disputes': { items: [dispute], meta },
      'PATCH /admin/disputes/d1': {},
    });
    const { user } = renderApp('/admin/disputes');
    await user.click(await screen.findByRole('button', { name: 'Close dispute' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Note'), 'Owner agreed.');
    await user.click(within(dialog).getByRole('button', { name: 'Close dispute' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'PATCH /admin/disputes/d1')?.body).toEqual({
        status: 'resolved',
        resolution: 'Owner agreed.',
      }),
    );
  });

  it('closes the boundary of a new area', () => {
    expect(parseCorners('24.1, 67.1\n24.2, 67.1\n24.2, 67.2').coordinates[0]).toEqual([
      [67.1, 24.1],
      [67.1, 24.2],
      [67.2, 24.2],
      [67.1, 24.1],
    ]);
  });
});
