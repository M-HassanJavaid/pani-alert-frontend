import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Receipt, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Button, Card, Checkbox, ErrorBanner, Icon, Input } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { safeReturnTo, setSignedIn, useAuth } from '@/lib/auth.js';
import { applyFieldErrors } from '@/lib/forms.js';
import { useCountdown, useTitle } from '@/lib/hooks.js';
import {
  CONSENT_TEXT,
  OTP_LENGTH,
  OTP_RESEND_SECONDS,
  otpRequestSchema,
  otpVerifySchema,
} from '@/shared/index.js';

const FEATURES = [
  [UsersRound, 'Pool with neighbours', 'Share a tanker and split the delivery charge.'],
  [Receipt, 'Honest prices', 'See the full price beside the official rate before you order.'],
  [BadgeCheck, 'Proof of delivery', 'Your code confirms the delivery and you confirm the gallons.'],
];

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Countdown shown when an address is locked or rate limited. */
function Wait({ error }) {
  const seconds = useCountdown(error?.details?.lockedUntil ?? error?.details?.retryAt);
  if (!seconds) return null;
  return <p className="text-small text-slate-700">Try again in {clock(seconds)}.</p>;
}

function EmailStep({ defaultEmail, onSent }) {
  const form = useForm({
    resolver: zodResolver(otpRequestSchema),
    defaultValues: { email: defaultEmail },
  });
  const send = useMutation({
    mutationFn: ({ email }) => api.post('/auth/otp/request', { email }),
    onSuccess: (_, { email }) => onSent(email),
    onError: (e) => applyFieldErrors(e, form.setError, ['email']),
  });
  return (
    <form noValidate className="grid gap-4" onSubmit={form.handleSubmit((v) => send.mutate(v))}>
      <Input
        label="Email address"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="name@example.com"
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
      {send.isError && <ErrorBanner error={send.error} />}
      <Wait error={send.error} />
      <Button type="submit" block online busy={send.isPending}>
        Email me a code
      </Button>
    </form>
  );
}

function CodeStep({ email, inviteToken, onBack }) {
  const queryClient = useQueryClient();
  const [sentAt, setSentAt] = useState(() => Date.now());
  const resendIn = useCountdown(new Date(sentAt + OTP_RESEND_SECONDS * 1000).toISOString());
  const form = useForm({
    resolver: zodResolver(otpVerifySchema),
    defaultValues: { email, code: '', emailReminders: true, inviteToken },
  });
  const verify = useMutation({
    mutationFn: (values) => api.post('/auth/otp/verify', values),
    onSuccess: ({ accessToken }) => {
      queryClient.removeQueries();
      setSignedIn(accessToken);
    },
    onError: () => form.setFocus('code'),
  });
  const resend = useMutation({
    mutationFn: () => api.post('/auth/otp/request', { email }),
    onSuccess: () => {
      setSentAt(Date.now());
      verify.reset();
    },
  });
  const wrongCode = verify.error?.code === 'AUTH_OTP_INVALID' ? verify.error.message : undefined;
  const problem = (verify.error && !wrongCode && verify.error) || resend.error;
  return (
    <form noValidate className="grid gap-4" onSubmit={form.handleSubmit((v) => verify.mutate(v))}>
      <p>
        We sent a code to <strong className="break-all">{email}</strong>.{' '}
        <button
          type="button"
          className="min-h-11 font-semibold text-tide-600 underline"
          onClick={onBack}
        >
          Change address
        </button>
      </p>
      <p className="text-small text-slate-700">Nothing after a minute? Look in your spam folder.</p>
      <Input
        label={`${OTP_LENGTH}-digit code`}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={OTP_LENGTH}
        inputClassName="font-mono text-h2 tracking-[0.3em]"
        error={form.formState.errors.code?.message ?? wrongCode}
        {...form.register('code')}
      />
      <Checkbox {...form.register('emailReminders')}>{CONSENT_TEXT}</Checkbox>
      {problem && <ErrorBanner error={problem} />}
      <Wait error={problem} />
      <Button type="submit" block online busy={verify.isPending}>
        Verify and continue
      </Button>
      <Button
        variant="quiet"
        block
        online
        disabled={resendIn > 0}
        busy={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {resendIn > 0 ? `Resend code in ${resendIn} s` : 'Resend code'}
      </Button>
    </form>
  );
}

export function LoginPage() {
  const [params] = useSearchParams();
  const status = useAuth((s) => s.status);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  useTitle('Sign in');
  if (status === 'in') return <Navigate to={safeReturnTo(params.get('returnTo')) ?? '/'} replace />;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-2 lg:py-10">
      {/* On a phone the form comes first, so nobody has to scroll to sign in. */}
      <div className="order-last rounded-panel bg-navy-900 p-6 text-white md:p-10 lg:order-none">
        <h1 className="text-display">Water delivered, without the phone calls</h1>
        <p className="mt-3 text-h3">Order a tanker in a minute and share the trip to pay less.</p>
        <ul className="mt-8 grid gap-5">
          {FEATURES.map(([icon, title, text]) => (
            <li key={title} className="flex gap-3">
              <Icon as={icon} size={24} className="mt-0.5 text-aqua-400" />
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-slate-200">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Card
        title={sent ? 'Enter your code' : 'Sign in or create an account'}
        className="mx-auto w-full max-w-md"
      >
        {sent ? (
          <CodeStep
            email={email}
            inviteToken={params.get('invite') ?? undefined}
            onBack={() => setSent(false)}
          />
        ) : (
          <EmailStep
            defaultEmail={email}
            onSent={(p) => {
              setEmail(p);
              setSent(true);
            }}
          />
        )}
        {!sent && (
          <p className="mt-4 border-t border-line pt-3 text-small text-slate-700">
            Own a tanker? We add owners ourselves, so{' '}
            <Link to="/help" className="font-semibold text-tide-600 underline">
              ask us to add you
            </Link>{' '}
            before you sign in.
          </p>
        )}
      </Card>
    </div>
  );
}
