import { useQuery } from '@tanstack/react-query';
import { MapPinned, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  Input,
  Loaded,
  Table,
  Tag,
  Textarea,
} from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { areaSchema } from '@/shared/index.js';
import { useAdminMutation } from './common.jsx';

/** Turns lines of "latitude, longitude" into a closed boundary. */
export function parseCorners(text) {
  const points = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/[,\s]+/).map(Number))
    .map(([lat, lng]) => [lng, lat]);
  const [first, last] = [points[0], points.at(-1)];
  if (points.length && (first[0] !== last[0] || first[1] !== last[1])) points.push(first);
  return { type: 'Polygon', coordinates: [points] };
}

function AddArea({ onClose }) {
  const [name, setName] = useState('');
  const [corners, setCorners] = useState('');
  const [errors, setErrors] = useState({});
  const add = useAdminMutation((area) => api.post('/admin/areas', area), 'Area added', onClose);
  const submit = (e) => {
    e.preventDefault();
    const parsed = areaSchema.safeParse({ name, polygon: parseCorners(corners) });
    if (parsed.success) {
      setErrors({});
      add.mutate(parsed.data);
      return;
    }
    const has = (field) => parsed.error.issues.find((i) => i.path[0] === field);
    setErrors({
      name: has('name')?.message,
      polygon: has('polygon') && 'Enter at least three corners, each as latitude, longitude.',
    });
  };
  return (
    <Dialog open onClose={onClose} title="Add an area">
      <form noValidate className="grid gap-4" onSubmit={submit}>
        <Input
          label="Area name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Textarea
          label="Corners of the boundary"
          helper="One corner on each line, in order, as latitude, longitude."
          rows={6}
          placeholder={'24.9200, 67.0900\n24.9260, 67.0900\n24.9260, 67.0980'}
          value={corners}
          onChange={(e) => setCorners(e.target.value)}
          error={errors.polygon}
        />
        {add.isError && <ErrorBanner error={add.error} />}
        <Button type="submit" online busy={add.isPending}>
          Add area
        </Button>
      </form>
    </Dialog>
  );
}

function ToggleArea({ area }) {
  const change = useAdminMutation(
    () => api.patch(`/admin/areas/${area.id}`, { active: !area.active }),
    area.active ? 'Area turned off' : 'Area turned on',
  );
  return (
    <Button small variant="quiet" online busy={change.isPending} onClick={() => change.mutate()}>
      {area.active ? 'Turn off' : 'Turn on'}
    </Button>
  );
}

const columns = [
  { key: 'name', label: 'Area' },
  { key: 'city', label: 'City' },
  {
    key: 'active',
    label: 'Status',
    render: (a) => (a.active ? <Tag variant="success">On</Tag> : <Tag>Off</Tag>),
  },
  { key: 'actions', label: 'Actions', hideLabel: true, render: (a) => <ToggleArea area={a} /> },
];

export function AreasPage() {
  const areas = useQuery({ queryKey: ['admin', 'areas'], queryFn: () => api.get('/admin/areas') });
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader
        title="Areas"
        detail="New addresses are accepted only inside an area that is on."
        action={
          <Button icon={Plus} onClick={() => setAdding(true)}>
            Add an area
          </Button>
        }
      />
      <Card>
        <Loaded query={areas}>
          {(rows) =>
            rows.length ? (
              <Table caption="Areas" columns={columns} rows={rows} />
            ) : (
              <EmptyState icon={MapPinned}>No areas yet.</EmptyState>
            )
          }
        </Loaded>
      </Card>
      {adding && <AddArea onClose={() => setAdding(false)} />}
    </>
  );
}
