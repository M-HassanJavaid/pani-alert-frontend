import { FileText, Mail, MapPinned, ReceiptText, ShieldAlert, Truck } from 'lucide-react';
import { Layout } from './Layout.jsx';

export { AreasPage } from '@/features/admin/AreasPage.jsx';
export { DisputesPage } from '@/features/admin/DisputesPage.jsx';
export { EmailsPage } from '@/features/admin/EmailsPage.jsx';
export { OrdersPage } from '@/features/admin/OrdersPage.jsx';
export { OwnersPage } from '@/features/admin/OwnersPage.jsx';
export { TemplatesPage } from '@/features/admin/TemplatesPage.jsx';

const items = [
  { to: '/admin/orders', label: 'Orders', icon: ReceiptText },
  { to: '/admin/disputes', label: 'Disputes', icon: ShieldAlert },
  { to: '/admin/emails', label: 'Email log', icon: Mail },
  { to: '/admin/owners', label: 'Owners', icon: Truck },
  { to: '/admin/areas', label: 'Areas', icon: MapPinned },
  { to: '/admin/templates', label: 'Templates', icon: FileText },
];

/** Admins have no profile page, so signing out sits in the header. */
export const AdminLayout = () => <Layout sidebar signOut items={items} />;
