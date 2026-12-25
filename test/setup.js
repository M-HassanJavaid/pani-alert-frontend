import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { useAuth } from '@/lib/auth.js';
import { useToasts } from '@/lib/toast.js';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView ??= () => {};

beforeEach(() => {
  useAuth.setState({ status: 'in', token: 'test' });
  useToasts.setState({ message: null, id: 0 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
