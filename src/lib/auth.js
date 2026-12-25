import { create } from 'zustand';

/** Sign-in state. The access token stays in memory; the refresh token is an httpOnly cookie. */
export const useAuth = create(() => ({ status: 'unknown', token: null }));

export const setSignedIn = (token) => useAuth.setState({ status: 'in', token });
export const setSignedOut = () => useAuth.setState({ status: 'out', token: null });

/** Only paths on this site; anything else could send people to a fake page. */
export const safeReturnTo = (value) => (value && /^\/(?![/\\])/.test(value) ? value : null);
export const homePathFor = (role) =>
  ({ owner: '/o/dash', admin: '/admin/orders' })[role] ?? '/c/home';
