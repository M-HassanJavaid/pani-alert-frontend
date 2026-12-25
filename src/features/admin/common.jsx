import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Input } from '@/components/ui/index.js';
import { api, queryString } from '@/lib/api.js';
import { useDebounced } from '@/lib/hooks.js';
import { toast } from '@/lib/toast.js';
import { formatDate, formatTime } from '@/shared/index.js';

export const dateTime = (at) => `${formatDate(at)}, ${formatTime(at)}`;

/** One page of an admin list. Changing a filter goes back to page 1. */
export function useAdminList(path, initial = {}) {
  const [filter, setState] = useState({ ...initial, page: 1 });
  const settled = useDebounced(filter);
  const query = queryString(settled);
  const list = useQuery({
    queryKey: ['admin', path, query],
    queryFn: () => api.page(`/admin/${path}${query}`),
    placeholderData: (old) => old,
  });
  return {
    list,
    filter,
    setFilter: (patch) => setState((now) => ({ ...now, page: 1, ...patch })),
    setPage: (page) => setState((now) => ({ ...now, page })),
  };
}

export function useAdminMutation(mutationFn, done, onSuccess) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast(done);
      onSuccess?.(...args);
    },
  });
}

export const Search = ({ label, helper, value, onChange }) => (
  <Input
    label={label}
    helper={helper}
    type="search"
    className="mb-4 max-w-md"
    value={value}
    onChange={(e) => onChange(e.target.value)}
  />
);
