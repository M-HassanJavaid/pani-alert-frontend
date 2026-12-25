import { Droplets, House, Mail, ReceiptText, UserRound } from 'lucide-react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { ErrorPage } from './app/ErrorPage.jsx';
import { Guard, RoleRedirect } from './app/guards.jsx';
import { Layout } from './app/Layout.jsx';
import { LoginPage } from './features/auth/LoginPage.jsx';
import { Help, NotFound, Privacy, Terms } from './features/info/InfoPages.jsx';

/** One bundle per role, loaded when that role signs in. */
const customer = (name) => async () => ({
  Component: (await import('./app/customerRoutes.jsx'))[name],
});

const owner = (name) => async () => ({
  Component: (await import('./app/ownerRoutes.jsx'))[name],
});

const admin = (name) => async () => ({
  Component: (await import('./app/adminRoutes.jsx'))[name],
});

const customerNav = [
  { to: '/c/home', label: 'Home', icon: House },
  { to: '/c/order', label: 'Order water', icon: Droplets },
  { to: '/c/orders', label: 'My orders', icon: ReceiptText },
  { to: '/c/messages', label: 'Messages', icon: Mail },
  { to: '/c/profile', label: 'Profile', icon: UserRound },
];

export const routes = [
  {
    ErrorBoundary: ErrorPage,
    HydrateFallback: () => null,
    element: (
      <>
        {/* A new page starts at the top; going back returns to where you were. */}
        <ScrollRestoration />
        <Outlet />
      </>
    ),
    children: [
      { path: '/', element: <RoleRedirect /> },
      {
        element: <Layout />,
        children: [
          { path: '/c/login', element: <LoginPage /> },
          {
            path: '/email/:action',
            lazy: async () => ({
              Component: (await import('./features/messages/EmailLinkPage.jsx')).EmailLinkPage,
            }),
          },
          { path: '/help', element: <Help /> },
          { path: '/terms', element: <Terms /> },
          { path: '/privacy', element: <Privacy /> },
          {
            element: <Guard role="customer" />,
            children: [{ path: '/c/address', lazy: customer('AddressPage') }],
          },
          {
            element: (
              <Guard role="owner" need={(me) => me.owner.status !== 'invited' && '/o/dash'} />
            ),
            children: [{ path: '/o/setup', lazy: owner('SetupPage') }],
          },
          { path: '*', element: <NotFound /> },
        ],
      },
      {
        path: '/c',
        element: (
          <Guard role="customer" need={(me) => !me.home && '/c/address'}>
            <Layout items={customerNav} />
          </Guard>
        ),
        children: [
          { path: 'home', lazy: customer('HomePage') },
          { path: 'order', lazy: customer('OrderPage') },
          { path: 'request', lazy: customer('RequestPage') },
          { path: 'track', lazy: customer('TrackPage') },
          { path: 'confirm', lazy: customer('ConfirmPage') },
          { path: 'orders', lazy: customer('OrdersPage') },
          { path: 'messages', lazy: customer('MessagesPage') },
          { path: 'profile', lazy: customer('ProfilePage') },
        ],
      },
      {
        path: '/o',
        element: <Guard role="owner" need={(me) => me.owner.status === 'invited' && '/o/setup'} />,
        children: [
          {
            lazy: owner('OwnerLayout'),
            children: [
              { path: 'dash', lazy: owner('DashboardPage') },
              { path: 'requests', lazy: owner('RequestsPage') },
              { path: 'trip', lazy: owner('TripPage') },
              { path: 'due', lazy: owner('DuePage') },
              { path: 'alerts', lazy: owner('AlertsPage') },
              { path: 'customers', lazy: owner('CustomersPage') },
              { path: 'customer/:homeId', lazy: owner('CustomerPage') },
              { path: 'earnings', lazy: owner('EarningsPage') },
              { path: 'settings', lazy: owner('SettingsPage') },
            ],
          },
        ],
      },
      {
        path: '/admin',
        element: <Guard role="admin" />,
        children: [
          {
            lazy: admin('AdminLayout'),
            children: [
              { path: 'orders', lazy: admin('OrdersPage') },
              { path: 'disputes', lazy: admin('DisputesPage') },
              { path: 'emails', lazy: admin('EmailsPage') },
              { path: 'owners', lazy: admin('OwnersPage') },
              { path: 'areas', lazy: admin('AreasPage') },
              { path: 'templates', lazy: admin('TemplatesPage') },
            ],
          },
        ],
      },
    ],
  },
];
