import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Dialog, ErrorBanner, Input } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { applyFieldErrors } from '@/lib/forms.js';
import { toast } from '@/lib/toast.js';
import { OTP_LENGTH, emailChangeSchema, otpRequestSchema } from '@/shared/index.js';

/** New address, then a code sent to it. */
export function EmailDialog({ onClose }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(null);
  const form = useForm({
    resolver: zodResolver(email ? emailChangeSchema : otpRequestSchema.pick({ email: true })),
    defaultValues: { email: '', code: '' },
  });
  const { errors } = form.formState;
  const save = useMutation({
    mutationFn: (v) =>
      email
        ? api.post('/me/email', { email, code: v.code })
        : api.post('/auth/otp/request', { email: v.email, purpose: 'email_change' }),
    onSuccess: (result, v) => {
      if (!email) return setEmail(v.email);
      queryClient.setQueryData(['me'], result);
      toast('Email address changed');
      return onClose();
    },
    onError: (e) => applyFieldErrors(e, form.setError, ['email', 'code']),
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Change email address"
      description={
        email
          ? `Enter the code we sent to ${email}.`
          : 'We send a code to the new address to check it is yours.'
      }
    >
      <form noValidate className="grid gap-4" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        {email ? (
          <Input
            key="code"
            label={`${OTP_LENGTH}-digit code`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={OTP_LENGTH}
            error={errors.code?.message}
            {...form.register('code')}
          />
        ) : (
          <Input
            key="email"
            label="New email address"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@example.com"
            error={errors.email?.message}
            {...form.register('email')}
          />
        )}
        {save.isError && <ErrorBanner error={save.error} />}
        <Button type="submit" online busy={save.isPending}>
          {email ? 'Change address' : 'Send code'}
        </Button>
      </form>
    </Dialog>
  );
}
