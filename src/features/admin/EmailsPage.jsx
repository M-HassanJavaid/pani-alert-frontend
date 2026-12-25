import { Mail } from 'lucide-react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  ChipGroup,
  EmptyState,
  Loaded,
  Pager,
  Table,
  Tag,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { Search, dateTime, useAdminList, useAdminMutation } from './common.jsx';

const STATUS = {
  queued: ['info', 'Waiting'],
  sent: ['success', 'Sent'],
  failed: ['danger', 'Failed'],
};

function Resend({ id }) {
  const send = useAdminMutation(() => api.post(`/admin/emails/${id}/resend`), 'Sending again');
  return (
    <Button
      small
      variant="secondary"
      online
      busy={send.isPending}
      onClick={() => send.mutate(undefined, { onError: (e) => toast(e.message) })}
    >
      Send again
    </Button>
  );
}

const columns = [
  { key: 'to', label: 'To', render: (m) => <span className="wrap-break-word">{m.to}</span> },
  {
    key: 'subject',
    label: 'Message',
    render: (m) => (
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-medium">{m.subject}</summary>
        <p className="max-w-md whitespace-pre-line">{m.body}</p>
        <p className="mt-1 text-small text-slate-500">{m.templateKey}</p>
      </details>
    ),
  },
  { key: 'createdAt', label: 'Created', render: (m) => dateTime(m.createdAt) },
  {
    key: 'status',
    label: 'Status',
    render: (m) => (
      <span>
        <Tag variant={STATUS[m.status][0]}>{STATUS[m.status][1]}</Tag>
        {m.error && <span className="block text-small text-danger-600">{m.error}</span>}
      </span>
    ),
  },
  {
    key: 'actions',
    label: 'Actions',
    hideLabel: true,
    render: (m) => m.canResend && <Resend id={m.id} />,
  },
];

export function EmailsPage() {
  const { list, filter, setFilter, setPage } = useAdminList('emails', { q: '', status: '' });
  return (
    <>
      <PageHeader title="Email log" />
      <Card>
        <Search
          label="Search emails"
          helper="A full email address, or part of a template name"
          value={filter.q}
          onChange={(q) => setFilter({ q })}
        />
        <div className="mb-4">
          <ChipGroup
            label="Status"
            options={[
              { value: '', label: 'All' },
              ...Object.entries(STATUS).map(([value, [, label]]) => ({ value, label })),
            ]}
            value={filter.status}
            onChange={(status) => setFilter({ status })}
          />
        </div>
        <Loaded query={list}>
          {({ items, meta }) =>
            items.length ? (
              <>
                <Table caption="Emails" columns={columns} rows={items} />
                <Pager meta={meta} onPage={setPage} />
              </>
            ) : (
              <EmptyState icon={Mail}>No emails found.</EmptyState>
            )
          }
        </Loaded>
      </Card>
    </>
  );
}
