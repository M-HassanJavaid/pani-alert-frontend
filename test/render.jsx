import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { Providers } from '@/app/providers.jsx';
import { routes } from '@/routes.jsx';

export const HOME = {
  id: 'a'.repeat(24),
  label: 'House 12, Lane 4',
  area: { id: 'b'.repeat(24), name: 'Block 5' },
  lane: 'Lane 4',
  houseNo: '12',
  landmark: '',
  type: 'house',
  tankGallons: 1000,
  location: { lat: 24.92, lng: 67.09 },
  hasOwner: true,
};
export const CUSTOMER = {
  id: 'c'.repeat(24),
  email: 'ahmed@example.com',
  phone: '+923001234567',
  role: 'customer',
  name: 'Ahmed',
  emailReminders: true,
  home: HOME,
};

/**
 * Answers fetch calls from a table keyed by `METHOD /path` (without the query string). Values are
 * the `data` to return, `{ status, error }` for a failure, or a function of the request body.
 */
export function mockApi(table) {
  const calls = [];
  const fetchMock = vi.fn(async (url, { method = 'GET', body } = {}) => {
    const [path, query = ''] = String(url).replace('/api/v1', '').split('?');
    const key = `${method} ${path}`;
    const input = body && JSON.parse(body);
    calls.push({ key, query, body: input });
    let answer = table[key];
    if (typeof answer === 'function') answer = await answer(input, query);
    if (answer === undefined)
      answer = { status: 404, error: { code: 'NOT_FOUND', message: `No mock for ${key}` } };
    const failed = Boolean(answer?.error && answer.status);
    const payload = failed
      ? { error: answer.error }
      : { data: answer?.items ?? answer, meta: answer?.meta };
    return new Response(JSON.stringify(payload), { status: failed ? answer.status : 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

export function renderApp(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return {
    user: userEvent.setup(),
    router,
    ...render(
      <Providers client={client}>
        <RouterProvider router={router} />
      </Providers>,
    ),
  };
}
