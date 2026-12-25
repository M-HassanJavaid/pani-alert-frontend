import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageHeader } from '@/app/Layout.jsx';
import { Button, Card, ErrorBanner, Input, Toggle } from '@/components/ui/index.js';
import { AddressForm } from '@/features/address/AddressForm.jsx';
import { api } from '@/lib/api.js';
import { applyFieldErrors } from '@/lib/forms.js';
import { useMe } from '@/lib/hooks.js';
import { toast } from '@/lib/toast.js';
import { formatPhone, phone, text } from '@/shared/index.js';
import { EmailDialog } from './EmailDialog.jsx';

const aboutSchema = z.object({ name: text('your name', 60), phone });

function ReminderToggle({ me }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (emailReminders) => api.patch('/me/consents', { emailReminders }),
    onMutate: (emailReminders) => {
      const before = queryClient.getQueryData(['me']);
      queryClient.setQueryData(['me'], { ...before, emailReminders });
      return before;
    },
    onSuccess: (result) => queryClient.setQueryData(['me'], result),
    onError: (error, _value, before) => {
      queryClient.setQueryData(['me'], before);
      toast(error.message);
    },
  });
  return (
    <Toggle
      label="Reminders and neighbour alerts"
      detail="By email. You always get messages about your own orders."
      checked={me.emailReminders}
      disabled={save.isPending}
      onChange={(v) => save.mutate(v)}
    />
  );
}

export function AboutYou({ me, children }) {
  const queryClient = useQueryClient();
  const [changing, setChanging] = useState(false);
  const form = useForm({
    resolver: zodResolver(aboutSchema),
    defaultValues: { name: me.name ?? '', phone: me.phone ? formatPhone(me.phone) : '' },
  });
  const save = useMutation({
    mutationFn: (values) => api.patch('/me', values),
    onSuccess: (result) => {
      queryClient.setQueryData(['me'], result);
      toast('Profile saved');
    },
    onError: (e) => applyFieldErrors(e, form.setError, ['name', 'phone']),
  });
  return (
    <Card title="About you">
      <form
        noValidate
        className="grid max-w-md gap-4"
        onSubmit={form.handleSubmit((v) => save.mutate(v))}
      >
        <Input
          label="Name"
          autoComplete="name"
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <Input
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={form.formState.errors.phone?.message}
          {...form.register('phone')}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-small font-medium text-slate-700">Email address</p>
            <p className="font-semibold break-all">{me.email}</p>
          </div>
          <Button small variant="secondary" onClick={() => setChanging(true)}>
            Change email
          </Button>
        </div>
        {children}
        {save.isError && <ErrorBanner error={save.error} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" online busy={save.isPending}>
            Save profile
          </Button>
          <Button variant="quiet" icon={LogOut} onClick={() => api.logout()}>
            Sign out
          </Button>
        </div>
      </form>
      {changing && <EmailDialog onClose={() => setChanging(false)} />}
    </Card>
  );
}

export function ProfilePage() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const onSaved = async () => {
    await queryClient.invalidateQueries();
    toast('Address saved');
  };
  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid gap-6">
        <AboutYou me={me}>
          <ReminderToggle me={me} />
        </AboutYou>
        <section id="address" aria-label="Delivery address">
          <h2 className="mb-3">Delivery address</h2>
          {/* A move creates a new home, so start the form again from it. */}
          <AddressForm
            key={me.home.id}
            home={me.home}
            submitLabel="Save address"
            onSaved={onSaved}
          />
        </section>
      </div>
    </>
  );
}
