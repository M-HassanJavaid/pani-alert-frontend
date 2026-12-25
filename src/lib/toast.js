import { create } from 'zustand';

export const useToasts = create(() => ({ message: null, id: 0 }));

/** Shows a short message at the bottom of the screen. */
export const toast = (message) => useToasts.setState((s) => ({ message, id: s.id + 1 }));
