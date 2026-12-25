import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import { Loaded } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { toast } from '@/lib/toast.js';
import { useOwnerQuery } from './common.jsx';
import { TankerForm } from './TankerForm.jsx';

export function SetupPage() {
  const settings = useOwnerQuery('/settings', { staleTime: Infinity });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const onSaved = async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
    toast('Your tanker is set up');
    navigate('/o/dash', { replace: true });
  };
  return (
    <>
      <PageHeader
        title="Set up your tanker"
        detail="You only need to do this once. You can change it later in Settings."
      />
      <Loaded query={settings}>
        {(data) => (
          <TankerForm
            settings={data}
            submitLabel="Finish setup"
            save={(values) => api.post('/owner/setup', values)}
            onSaved={onSaved}
          />
        )}
      </Loaded>
    </>
  );
}
