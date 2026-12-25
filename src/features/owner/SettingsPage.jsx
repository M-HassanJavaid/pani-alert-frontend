import { useQueryClient } from '@tanstack/react-query';
import { Copy, LogOut } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/app/Layout.jsx';
import { Banner, Button, Card, Loaded, Toggle } from '@/components/ui/index.js';
import { EmailDialog } from '@/features/profile/EmailDialog.jsx';
import { api } from '@/lib/api.js';
import { useMe } from '@/lib/hooks.js';
import { toast } from '@/lib/toast.js';
import { useOwnerMutation, useOwnerQuery } from './common.jsx';
import { TankerForm } from './TankerForm.jsx';

async function save(before, { pricePer1000, deliveryCharge, ...tanker }) {
  await api.patch('/owner/settings', tanker);
  if (pricePer1000 !== before.pricePer1000 || deliveryCharge !== before.deliveryCharge)
    await api.post('/owner/prices', { pricePer1000, deliveryCharge });
}

/** A switch that saves at once. */
export function SettingToggle({ name, on = true, off = false, value, ...rest }) {
  const change = useOwnerMutation((v) => api.patch('/owner/settings', { [name]: v ? on : off }), {
    onError: (e) => toast(e.message),
  });
  // Shows the new position while saving, and goes back by itself if that fails.
  const checked = change.isPending ? change.variables : value === on;
  return (
    <Toggle {...rest} checked={checked} disabled={change.isPending} onChange={change.mutate} />
  );
}

function InviteCard({ url }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
    } catch {
      toast('Copying is blocked. Select the link instead.');
    }
  };
  return (
    <Card title="Invite your customers">
      <p className="mb-3 text-slate-700">
        People who sign up with this link are matched to you when you serve their area.
      </p>
      <p className="mb-3 rounded-card bg-slate-100 p-3 break-all select-all">{url}</p>
      <Button variant="secondary" icon={Copy} onClick={copy}>
        Copy the link
      </Button>
    </Card>
  );
}

function AccountCard() {
  const { data: me } = useMe();
  const [changing, setChanging] = useState(false);
  return (
    <Card title="Account">
      <p className="text-small font-medium text-slate-700">Email address</p>
      <p className="mb-3 font-semibold break-all">{me.email}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setChanging(true)}>
          Change email
        </Button>
        <Button variant="quiet" icon={LogOut} onClick={() => api.logout()}>
          Sign out
        </Button>
      </div>
      {changing && <EmailDialog onClose={() => setChanging(false)} />}
    </Card>
  );
}

export function SettingsPage() {
  const settings = useOwnerQuery('/settings');
  const queryClient = useQueryClient();
  return (
    <>
      <PageHeader title="Settings" />
      <Loaded query={settings}>
        {(data) => (
          <div className="grid gap-4">
            {data.status === 'paused' && (
              <Banner variant="warning" title="Your service is paused">
                Customers cannot send you new requests.
              </Banner>
            )}
            <TankerForm
              settings={data}
              submitLabel="Save settings"
              save={(values) => save(data, values)}
              onSaved={() => {
                queryClient.invalidateQueries({ queryKey: ['me'] });
                toast('Settings saved');
              }}
            />
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <Card title="Service and emails" className="grid gap-2">
                <SettingToggle
                  name="status"
                  on="active"
                  off="paused"
                  value={data.status}
                  label="Taking requests"
                  detail="Turn this off to pause your service."
                />
                <SettingToggle
                  name="emailNewRequest"
                  value={data.emailNewRequest}
                  label="Email me about new requests"
                />
                <SettingToggle
                  name="forecastEmail"
                  value={data.forecastEmail}
                  label="Email me the evening forecast"
                  detail="Choose the alert level on the Alerts page."
                />
              </Card>
              <div className="grid gap-4">
                <InviteCard url={data.inviteUrl} />
                <AccountCard />
              </div>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
