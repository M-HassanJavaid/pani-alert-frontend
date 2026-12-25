import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  OptionRows,
  Textarea,
} from '@/components/ui/index.js';
import { ClipboardCheck } from 'lucide-react';
import { api } from '@/lib/api.js';
import { applyFieldErrors, toNumber } from '@/lib/forms.js';
import { toast } from '@/lib/toast.js';
import { amountAfterDelivery, confirmSchema, formatGallons, formatMoney } from '@/shared/index.js';
import { ActionBar, CurrentOrder, nextStep } from './common.jsx';
import { StarRating } from './StarRating.jsx';

function ConfirmForm({ order }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(confirmSchema),
    defaultValues: { received: 'all', receivedGallons: undefined, stars: undefined, note: '' },
  });
  const { errors, isSubmitted } = form.formState;
  const [received, receivedGallons] = form.watch(['received', 'receivedGallons']);
  // Fields that no longer apply must not block the form.
  useEffect(() => {
    if (received !== 'less') form.setValue('receivedGallons', undefined);
    form.clearErrors();
  }, [received, form]);

  const amount = amountAfterDelivery({
    ...order,
    total: order.price.total,
    received,
    receivedGallons: Math.min(receivedGallons || 0, order.gallons),
  });
  const confirm = useMutation({
    mutationFn: (values) => api.post(`/orders/${order.id}/confirm`, values),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['refill'] });
      toast('Thank you. Delivery confirmed.');
      navigate('/c/home', { state: { confirmed: result.amount } });
    },
    onError: (e) => applyFieldErrors(e, form.setError, ['receivedGallons', 'stars', 'note']),
  });
  // What the server said was about the old answer, so any change clears it.
  const { reset: forgetProblem } = confirm;
  useEffect(() => {
    forgetProblem();
    if (isSubmitted && receivedGallons > 0) form.clearErrors('receivedGallons');
  }, [received, receivedGallons, isSubmitted, forgetProblem, form]);
  const counted = received !== 'less' || receivedGallons > 0;
  return (
    <form
      noValidate
      className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]"
      onSubmit={form.handleSubmit((v) => confirm.mutate(v))}
    >
      <Card title="What did you receive?" className="grid gap-4">
        <Controller
          control={form.control}
          name="received"
          render={({ field }) => (
            <OptionRows
              label="Gallons received"
              hideLabel
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'all', label: `All ${formatGallons(order.gallons)}` },
                { value: 'less', label: 'Less than ordered' },
                { value: 'none', label: 'Nothing arrived' },
              ]}
            />
          )}
        />
        {received === 'less' && (
          <Input
            label="Gallons received"
            inputMode="numeric"
            helper={`You ordered ${formatGallons(order.gallons)}.`}
            error={errors.receivedGallons?.message}
            {...form.register('receivedGallons', { setValueAs: toNumber })}
          />
        )}
        <Controller
          control={form.control}
          name="stars"
          render={({ field }) => (
            <StarRating
              label={`Rate ${order.owner.businessName}${received === 'all' ? '' : ' (optional)'}`}
              value={field.value}
              onChange={field.onChange}
              error={errors.stars?.message}
            />
          )}
        />
        <Textarea
          label={received === 'none' ? 'What happened?' : 'Note'}
          optional={received !== 'none'}
          error={errors.note?.message}
          {...form.register('note')}
        />
      </Card>
      <Card title="Amount to pay in cash">
        <p className="font-display text-h1 font-bold" aria-live="polite">
          {counted ? formatMoney(amount) : 'Enter the gallons first'}
        </p>
        {received !== 'all' && (
          <p className="mt-2 text-slate-700">
            We tell the owner and mark this trip as a short delivery, so our team can follow up.
          </p>
        )}
        <div className="mt-4 grid gap-3">
          {confirm.isError && <ErrorBanner error={confirm.error} />}
          <ActionBar>
            <Button type="submit" block online busy={confirm.isPending}>
              Confirm delivery
            </Button>
          </ActionBar>
        </div>
      </Card>
    </form>
  );
}

function Confirm({ order }) {
  if (order.status === 'delivered') return <ConfirmForm order={order} />;
  if (order.status === 'auto_closed')
    return (
      <Banner title="This delivery is already closed">
        We closed it because 24 hours passed. Contact us from the Help page if something was wrong.
      </Banner>
    );
  const step = nextStep(order) ?? { to: '/c/orders', label: 'See my orders' };
  return (
    <Card>
      <EmptyState icon={ClipboardCheck} action={<ButtonLink to={step.to}>{step.label}</ButtonLink>}>
        {order.status === 'confirmed'
          ? 'You have already confirmed this delivery. Thank you.'
          : 'You can confirm once your water has been delivered.'}
      </EmptyState>
    </Card>
  );
}

export const ConfirmPage = () => (
  <>
    <PageHeader title="Confirm delivery" />
    <CurrentOrder>{(order) => <Confirm key={order.id} order={order} />}</CurrentOrder>
  </>
);
