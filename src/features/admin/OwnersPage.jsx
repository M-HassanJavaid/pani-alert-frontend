import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Plus, Truck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Banner,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  Input,
  Loaded,
  Table,
  Tag,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { applyFieldErrors } from '@/lib/forms.js';
import { ownerInviteSchema } from '@/shared/index.js';
import { useAdminMutation } from './common.jsx';

const STATUS = {
  invited: ['info', 'Invited'],
  active: ['success', 'Active'],
  paused: ['neutral', 'Paused'],
  suspended: ['danger', 'Suspended'],
};

function Invite({ onClose }) {
  const form = useForm({
    resolver: zodResolver(ownerInviteSchema),
    defaultValues: { email: '', businessName: '', convertCustomer: false },
  });
  const { errors } = form.formState;
  const send = useAdminMutation(
    (values) => api.post('/admin/owners/invite', values),
    'Owner added',
    onClose,
  );
  const typed = form.watch('email');
  // Asked again if the address changes, because the yes was for that one person.
  const isCustomer =
    send.error?.code === 'OWNER_IS_CUSTOMER' && send.variables.email === typed.trim().toLowerCase();
  return (
    <Dialog
      open
      onClose={onClose}
      title="Add an owner"
      description="They sign in with this email address and set up their tanker."
    >
      <form
        noValidate
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) =>
          send.mutate(
            { ...values, convertCustomer: isCustomer },
            {
              onError: (e) => applyFieldErrors(e, form.setError, ['email', 'businessName']),
            },
          ),
        )}
      >
        <Input
          label="Business name"
          error={errors.businessName?.message}
          {...form.register('businessName')}
        />
        <Input
          label="Email address"
          type="email"
          autoComplete="off"
          error={errors.email?.message}
          {...form.register('email')}
        />
        {isCustomer ? (
          <Banner variant="warning" title="This address belongs to a customer">
            Their account becomes an owner account. Their saved home is removed, so they can no
            longer order water with it. Past orders stay on record.
          </Banner>
        ) : (
          send.isError && <ErrorBanner error={send.error} />
        )}
        <Button type="submit" online busy={send.isPending}>
          {isCustomer ? 'Make them an owner' : 'Add owner'}
        </Button>
      </form>
    </Dialog>
  );
}

function StatusDialog({ owner, onClose }) {
  const suspend = owner.verified && owner.status !== 'suspended';
  const change = useAdminMutation(
    () =>
      api.patch(`/admin/owners/${owner.id}/status`, { status: suspend ? 'suspended' : 'active' }),
    suspend ? 'Owner suspended' : 'Owner active',
    onClose,
  );
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${suspend ? 'Suspend' : 'Activate'} ${owner.businessName}?`}
      description={
        suspend
          ? 'Customers can no longer order from them, and they lose access to their dashboard.'
          : 'This also marks them as a verified owner.'
      }
    >
      <div className="grid gap-3">
        {change.isError && <ErrorBanner error={change.error} />}
        <Button
          variant={suspend ? 'destructive' : 'primary'}
          online
          busy={change.isPending}
          onClick={() => change.mutate()}
        >
          {suspend ? 'Suspend' : 'Activate'}
        </Button>
      </div>
    </Dialog>
  );
}

export function OwnersPage() {
  const owners = useQuery({
    queryKey: ['admin', 'owners'],
    queryFn: () => api.get('/admin/owners'),
  });
  const [inviting, setInviting] = useState(false);
  const [changing, setChanging] = useState(null);
  const columns = [
    { key: 'businessName', label: 'Owner' },
    {
      key: 'email',
      label: 'Contact',
      render: (o) => (
        <span className="wrap-break-word">
          {o.email}
          {o.phone && <span className="block text-small">{o.phone}</span>}
        </span>
      ),
    },
    { key: 'areas', label: 'Areas', render: (o) => o.areas.join(', ') || 'None yet' },
    {
      key: 'reliabilityScore',
      label: 'Reliability',
      render: (o) => (o.reliabilityScore == null ? 'New' : `${o.reliabilityScore} of 100`),
    },
    { key: 'rating', label: 'Rating', render: (o) => o.rating ?? 'None yet' },
    {
      key: 'status',
      label: 'Status',
      render: (o) => (
        <span className="flex flex-wrap gap-1">
          <Tag variant={STATUS[o.status][0]}>{STATUS[o.status][1]}</Tag>
          {!o.verified && o.status !== 'invited' && <Tag variant="warning">Not verified</Tag>}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      hideLabel: true,
      render: (o) =>
        o.status !== 'invited' && (
          <Button small variant="quiet" onClick={() => setChanging(o)}>
            {o.verified && o.status !== 'suspended' ? 'Suspend' : 'Activate'}
          </Button>
        ),
    },
  ];
  return (
    <>
      <PageHeader
        title="Owners"
        action={
          <Button icon={Plus} onClick={() => setInviting(true)}>
            Add an owner
          </Button>
        }
      />
      <Card>
        <Loaded query={owners}>
          {(rows) =>
            rows.length ? (
              <Table caption="Owners" columns={columns} rows={rows} />
            ) : (
              <EmptyState icon={Truck}>No owners yet.</EmptyState>
            )
          }
        </Loaded>
      </Card>
      {inviting && <Invite onClose={() => setInviting(false)} />}
      {changing && <StatusDialog owner={changing} onClose={() => setChanging(null)} />}
    </>
  );
}
