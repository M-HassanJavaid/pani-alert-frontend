import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  ChipGroup,
  Dialog,
  EmptyState,
  ErrorBanner,
  Loaded,
  OptionRows,
  Pager,
  Table,
  Tag,
  Textarea,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { applyFieldErrors } from '@/lib/forms.js';
import { disputePatchSchema, formatGallons, formatNumber } from '@/shared/index.js';
import { dateTime, useAdminList, useAdminMutation } from './common.jsx';

const REASONS = { short: 'Less water', none: 'No water', other: 'Stop locked after wrong codes' };
const STATUS = {
  open: ['warning', 'Open'],
  resolved: ['success', 'Resolved'],
  rejected: ['neutral', 'Rejected'],
};

function Settle({ dispute, onClose }) {
  const form = useForm({
    resolver: zodResolver(disputePatchSchema),
    defaultValues: { status: 'resolved', resolution: '' },
  });
  const { errors } = form.formState;
  const send = useAdminMutation(
    (values) => api.patch(`/admin/disputes/${dispute.id}`, values),
    'Dispute closed',
    onClose,
  );
  const rows = (name, label, options) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <OptionRows
          label={label}
          options={options}
          value={field.value}
          onChange={field.onChange}
          error={errors[name]?.message}
        />
      )}
    />
  );
  return (
    <Dialog open onClose={onClose} title={`Close dispute, ${dispute.orderNumber}`}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) =>
          send.mutate(values, {
            onError: (e) => applyFieldErrors(e, form.setError, ['outcome', 'resolution']),
          }),
        )}
      >
        {dispute.note && <p>“{dispute.note}”</p>}
        {dispute.needsOutcome &&
          rows('outcome', 'What happened at this stop?', [
            { value: 'delivered', label: 'The water was delivered' },
            { value: 'not_delivered', label: 'The water was not delivered' },
          ])}
        {/* A locked stop is not a complaint, so there is no report to agree with. */}
        {!dispute.needsOutcome &&
          rows('status', 'Decision', [
            { value: 'resolved', label: 'Resolved', detail: 'The report was right.' },
            { value: 'rejected', label: 'Rejected', detail: 'The report was not right.' },
          ])}
        <Textarea
          label="Note"
          maxLength={500}
          error={errors.resolution?.message}
          {...form.register('resolution')}
        />
        {send.isError && <ErrorBanner error={send.error} />}
        <Button type="submit" online busy={send.isPending}>
          Close dispute
        </Button>
      </form>
    </Dialog>
  );
}

export function DisputesPage() {
  const { list, filter, setFilter, setPage } = useAdminList('disputes', { status: 'open' });
  const [settling, setSettling] = useState(null);
  const columns = [
    { key: 'orderNumber', label: 'Order' },
    {
      key: 'home',
      label: 'Customer',
      render: (d) => (
        <span>
          {d.home}
          {d.customerPhone && <span className="block text-small">{d.customerPhone}</span>}
        </span>
      ),
    },
    { key: 'ownerName', label: 'Owner' },
    {
      key: 'reason',
      label: 'Report',
      render: (d) => (
        <span>
          {REASONS[d.reason]}
          {d.claimedGallons != null && (
            <span className="block text-small">
              {formatNumber(d.claimedGallons)} of {formatGallons(d.orderedGallons)}
            </span>
          )}
          {d.customerClaims > 1 && (
            <span className="block text-small">{d.customerClaims} reports by this customer</span>
          )}
        </span>
      ),
    },
    { key: 'createdAt', label: 'Reported', render: (d) => dateTime(d.createdAt) },
    {
      key: 'status',
      label: 'Status',
      render: (d) =>
        d.status === 'open' ? (
          <Button small onClick={() => setSettling(d)}>
            Close dispute
          </Button>
        ) : (
          <span>
            <Tag variant={STATUS[d.status][0]}>{STATUS[d.status][1]}</Tag>
            {d.resolution && <span className="block text-small">{d.resolution}</span>}
          </span>
        ),
    },
  ];
  return (
    <>
      <PageHeader title="Disputes" detail="Short deliveries and stops locked after wrong codes." />
      <Card className="grid gap-4">
        <ChipGroup
          label="Show"
          options={[
            ...Object.entries(STATUS).map(([value, [, label]]) => ({ value, label })),
            { value: '', label: 'All' },
          ]}
          value={filter.status}
          onChange={(status) => setFilter({ status })}
        />
        <Loaded query={list}>
          {({ items, meta }) =>
            items.length ? (
              <div>
                <Table caption="Disputes" columns={columns} rows={items} />
                <Pager meta={meta} onPage={setPage} />
              </div>
            ) : (
              <EmptyState icon={ShieldCheck}>No disputes here.</EmptyState>
            )
          }
        </Loaded>
      </Card>
      {settling && <Settle dispute={settling} onClose={() => setSettling(null)} />}
    </>
  );
}
