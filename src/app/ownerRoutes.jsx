import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarClock,
  Inbox,
  LayoutDashboard,
  Settings,
  Truck,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { Banner } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { useMe } from '@/lib/hooks.js';
import { Layout } from './Layout.jsx';

export { AlertsPage } from '@/features/owner/AlertsPage.jsx';
export { CustomerPage } from '@/features/owner/CustomerPage.jsx';
export { CustomersPage } from '@/features/owner/CustomersPage.jsx';
export { DashboardPage } from '@/features/owner/DashboardPage.jsx';
export { DuePage } from '@/features/owner/DuePage.jsx';
export { EarningsPage } from '@/features/owner/EarningsPage.jsx';
export { RequestsPage } from '@/features/owner/RequestsPage.jsx';
export { SettingsPage } from '@/features/owner/SettingsPage.jsx';
export { SetupPage } from '@/features/owner/SetupPage.jsx';
export { TripPage } from '@/features/owner/TripPage.jsx';

const items = [
  { to: '/o/dash', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/o/requests', label: 'Requests', icon: Inbox },
  { to: '/o/trip', label: 'Active trip', icon: Truck },
  { to: '/o/due', label: 'Due soon', icon: CalendarClock },
  { to: '/o/alerts', label: 'Alerts', icon: Bell },
  { to: '/o/customers', label: 'Customers', icon: UsersRound },
  { to: '/o/earnings', label: 'Earnings', icon: Wallet },
  { to: '/o/settings', label: 'Settings', icon: Settings },
];

export function OwnerLayout() {
  const { data: me } = useMe();
  const suspended = me.owner.status === 'suspended';
  const badges = useQuery({
    queryKey: ['owner', 'badges'],
    queryFn: () => api.get('/owner/badges'),
    refetchInterval: 15_000,
    enabled: !suspended,
  });
  if (suspended)
    return (
      <div className="mx-auto max-w-page p-6">
        <Banner variant="warning" title="Your account is suspended">
          Please contact support to use Paani Alert again.
        </Banner>
      </div>
    );
  const { requests, alerts } = badges.data ?? {};
  return <Layout sidebar items={items} badges={{ '/o/requests': requests, '/o/alerts': alerts }} />;
}
