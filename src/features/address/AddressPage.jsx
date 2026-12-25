import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/app/Layout.jsx';
import { useMe } from '@/lib/hooks.js';
import { toast } from '@/lib/toast.js';
import { AddressForm } from './AddressForm.jsx';

export function AddressPage() {
  const me = useMe();
  const navigate = useNavigate();
  const { state } = useLocation();
  const queryClient = useQueryClient();
  const onSaved = async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
    toast('Address saved');
    navigate(state?.from ?? '/c/home', { replace: true });
  };
  return (
    <>
      <PageHeader title="Where should we deliver?" detail="You only need to do this once." />
      <AddressForm home={me.data.home} submitLabel="Save address and continue" onSaved={onSaved} />
    </>
  );
}
