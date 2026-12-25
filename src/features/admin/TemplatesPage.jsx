import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { PageHeader } from '@/app/Layout.jsx';
import { Button, Card, ErrorBanner, Input, Loaded, Textarea } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { templatePatchSchema } from '@/shared/index.js';
import { useAdminMutation } from './common.jsx';

const title = (key) =>
  key === 'otp' ? 'Sign-in code' : key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());

function Template({ template }) {
  const values = { subject: template.subject, text: template.text };
  const form = useForm({ resolver: zodResolver(templatePatchSchema), values });
  const { errors, isDirty } = form.formState;
  const save = useAdminMutation(
    (v) => api.patch(`/admin/templates/${template.key}`, v),
    'Template saved',
  );
  return (
    <Card title={title(template.key)}>
      <form noValidate className="grid gap-3" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Input label="Subject" error={errors.subject?.message} {...form.register('subject')} />
        <Textarea
          label="Message"
          rows={4}
          helper={
            template.placeholders.length
              ? `Keep these: ${template.placeholders.join(' ')}`
              : undefined
          }
          error={errors.text?.message}
          {...form.register('text')}
        />
        {save.isError && <ErrorBanner error={save.error} />}
        <div className="flex items-center gap-3">
          <Button type="submit" small online busy={save.isPending} disabled={!isDirty}>
            Save
          </Button>
          <span className="text-small text-slate-500">Version {template.version}</span>
        </div>
      </form>
    </Card>
  );
}

export function TemplatesPage() {
  const templates = useQuery({
    queryKey: ['admin', 'templates'],
    queryFn: () => api.get('/admin/templates'),
  });
  return (
    <>
      <PageHeader title="Email templates" detail="Changes apply to emails written from now on." />
      <Loaded query={templates}>
        {(list) => (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {list.map((t) => (
              <Template key={t.key} template={t} />
            ))}
          </div>
        )}
      </Loaded>
    </>
  );
}
