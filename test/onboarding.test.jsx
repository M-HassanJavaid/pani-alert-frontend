import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { safeReturnTo, useAuth } from '@/lib/auth.js';
import { CUSTOMER, HOME, mockApi, renderApp } from './render.jsx';

const signedOut = () => useAuth.setState({ status: 'out', token: null });
const square = {
  type: 'Polygon',
  coordinates: [
    [
      [67, 24],
      [68, 24],
      [68, 25],
      [67, 25],
      [67, 24],
    ],
  ],
};
const AREAS = [{ id: HOME.area.id, name: 'Block 5', polygon: square }];

describe('sign in (C1)', () => {
  it('checks the address, sends the code and signs in', async () => {
    signedOut();
    const calls = mockApi({
      'POST /auth/otp/request': {},
      'POST /auth/otp/verify': { accessToken: 't', isNew: false, role: 'customer' },
      'GET /me': CUSTOMER,
    });
    const { user, router } = renderApp('/c/login?returnTo=%2Fc%2Fhome&invite=abc');
    await user.type(screen.getByLabelText('Email address'), '123');
    await user.click(screen.getByRole('button', { name: 'Email me a code' }));
    expect(
      await screen.findByText('Enter an email address like name@example.com.'),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Email address'));
    await user.type(screen.getByLabelText('Email address'), 'Ahmed@Example.com');
    await user.click(screen.getByRole('button', { name: 'Email me a code' }));
    await user.type(await screen.findByLabelText('6-digit code'), '123456');
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('button', { name: /Resend code in/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/c/home'));
    expect(calls.find((c) => c.key === 'POST /auth/otp/verify').body).toEqual({
      email: 'ahmed@example.com',
      code: '123456',
      emailReminders: true,
      inviteToken: 'abc',
    });
  });

  it('explains a wrong code beside the field, and a lock with a timer', async () => {
    signedOut();
    let tries = 0;
    mockApi({
      'POST /auth/otp/request': {},
      'POST /auth/otp/verify': () =>
        (tries += 1) === 1
          ? {
              status: 400,
              error: {
                code: 'AUTH_OTP_INVALID',
                message: 'That code does not match. Please try again.',
              },
            }
          : {
              status: 429,
              error: {
                code: 'AUTH_OTP_LOCKED',
                message: 'Too many wrong codes. Please wait 15 minutes.',
                details: { lockedUntil: new Date(Date.now() + 900_000).toISOString() },
              },
            },
    });
    const { user } = renderApp('/c/login');
    await user.type(screen.getByLabelText('Email address'), 'ahmed@example.com{Enter}');
    await user.type(await screen.findByLabelText('6-digit code'), '000000{Enter}');
    expect(
      await screen.findByText('That code does not match. Please try again.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(await screen.findByText(/Try again in 1[45]:/)).toBeInTheDocument();
  });

  it('sends people back where they were after a session expires', async () => {
    mockApi({
      'GET /me': { status: 401, error: { code: 'UNAUTHENTICATED', message: 'x' } },
      'POST /auth/refresh': { status: 401, error: { code: 'UNAUTHENTICATED', message: 'x' } },
    });
    const { router } = renderApp('/c/home?x=1');
    await waitFor(() => expect(router.state.location.pathname).toBe('/c/login'));
    expect(router.state.location.search).toBe('?returnTo=%2Fc%2Fhome%3Fx%3D1');
  });

  it('never returns to another site', () => {
    expect(safeReturnTo('//evil.example')).toBeNull();
    expect(safeReturnTo('/\\evil.example')).toBeNull();
    expect(safeReturnTo('https://evil.example')).toBeNull();
    expect(safeReturnTo('/c/order?pool=1')).toBe('/c/order?pool=1');
  });
});

describe('address (C2)', () => {
  it('asks for missing details, then saves', async () => {
    let home = null;
    const calls = mockApi({
      'GET /me': () => ({ ...CUSTOMER, name: null, phone: null, home }),
      'GET /areas': AREAS,
      'POST /homes': () => (home = HOME),
    });
    const { user, router } = renderApp('/c/home');
    await user.click(await screen.findByRole('button', { name: 'Save address and continue' }));
    expect(await screen.findByText('Choose your area.')).toBeInTheDocument();
    expect(screen.getByText('Choose your tank size.')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Area'), 'Block 5');
    await user.type(screen.getByLabelText('Lane or street'), 'Lane 4');
    await user.type(screen.getByLabelText('House number'), '12');
    await user.type(screen.getByLabelText('Mobile number'), '0300 1234567');
    await user.click(screen.getByRole('radio', { name: '1,000 gal' }));
    await user.click(screen.getByRole('button', { name: 'Save address and continue' }));
    expect(await screen.findByText('Enter your name.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Your name'), 'Ahmed Raza');
    await user.click(screen.getByRole('button', { name: 'Save address and continue' }));
    // The pin still sits in the middle of the area, which is nobody's gate.
    expect(await screen.findByText(/Move the pin to your gate/)).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /homes')).toBe(false);
    await user.click(screen.getByRole('button', { name: 'The pin is on my gate' }));
    await user.click(screen.getByRole('button', { name: 'Save address and continue' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/c/home'));
    expect(calls.find((c) => c.key === 'POST /homes').body).toMatchObject({
      areaId: HOME.area.id,
      location: { lat: 24.5, lng: 67.5 },
      tankGallons: 1000,
      name: 'Ahmed Raza',
      phone: '+923001234567',
    });
  });

  it('offers the waitlist outside the service area', async () => {
    mockApi({
      'GET /me': CUSTOMER,
      'GET /areas': AREAS,
      [`PATCH /homes/${HOME.id}`]: {
        status: 422,
        error: { code: 'HOME_OUTSIDE_AREA', message: 'We do not serve this area yet.' },
      },
      'POST /homes/waitlist': { joined: true },
    });
    const { user } = renderApp('/c/address');
    await user.click(await screen.findByRole('button', { name: 'Save address and continue' }));
    await user.type(await screen.findByLabelText('Your area'), 'Clifton');
    await user.click(screen.getByRole('button', { name: 'Tell me when you serve it' }));
    expect(await screen.findByText(/We will email you when we start serving/)).toBeInTheDocument();
  });
});
