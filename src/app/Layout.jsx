import { LogOut } from 'lucide-react';
import { Suspense, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from '@/components/Logo.jsx';
import { Button, Icon, OfflineBanner, SkeletonCards, cx } from '@/components/ui/index.js';
import { api } from '@/lib/api.js';
import { useMe, useTitle } from '@/lib/hooks.js';

const tab = ({ isActive }) =>
  cx(
    'relative inline-flex min-h-11 items-center gap-2 rounded-input px-3 font-medium whitespace-nowrap transition-colors',
    isActive ? 'bg-tide-50 text-tide-700' : 'text-slate-700 hover:bg-sand-50 hover:text-navy-900',
  );

function Badge({ count }) {
  if (!count) return null;
  return (
    <span className="rounded-pill bg-tide-600 px-2 text-micro font-semibold text-white">
      {count}
      <span className="sr-only"> new</span>
    </span>
  );
}

const Links = ({ items, badges = {} }) =>
  items.map(({ to, label, icon }) => (
    <NavLink key={to} to={to} className={tab}>
      <Icon as={icon} />
      {label}
      <Badge count={badges[to]} />
    </NavLink>
  ));

/** How many links fit side by side on a phone, with the icon above the label. */
const FITS = 5;
const compactTab = ({ isActive }) =>
  cx(
    'relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-input px-0.5 text-center text-micro font-medium transition-colors',
    isActive ? 'bg-tide-50 text-tide-700' : 'text-slate-700 hover:bg-sand-50 hover:text-navy-900',
  );

/** The links under the header on phones and tablets. A long row scrolls to the current page. */
function SmallNav({ items, badges }) {
  const row = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const [nav, link] = [row.current, row.current?.querySelector('[aria-current="page"]')];
    if (link) nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [pathname]);
  const fits = items.length <= FITS;
  return (
    <nav
      ref={row}
      aria-label="Main"
      className={cx(
        'relative flex border-t border-line py-1 lg:hidden',
        fits ? 'gap-0.5 px-1' : 'gap-1 overflow-x-auto px-3',
      )}
    >
      {fits ? (
        items.map(({ to, label, icon }) => (
          <NavLink key={to} to={to} className={compactTab}>
            <Icon as={icon} />
            {label}
          </NavLink>
        ))
      ) : (
        <Links items={items} badges={badges} />
      )}
    </nav>
  );
}

function Page({ className }) {
  const { pathname } = useLocation();
  return (
    <main id="main" tabIndex={-1} className={cx('w-full min-w-0 flex-1 outline-none', className)}>
      <Suspense fallback={<SkeletonCards />}>
        <div key={pathname} className="animate-page">
          <Outlet />
        </div>
      </Suspense>
    </main>
  );
}

const Footer = () => (
  <footer className="border-t border-line bg-white">
    <nav
      aria-label="Help and policies"
      className="mx-auto flex max-w-page flex-wrap items-center gap-x-2 px-4 py-2 text-small md:px-6"
    >
      {[
        ['/help', 'Help and contact'],
        ['/terms', 'Terms'],
        ['/privacy', 'Privacy'],
      ].map(([to, label]) => (
        <Link
          key={to}
          to={to}
          className="inline-flex min-h-11 items-center px-2 text-slate-700 underline-offset-4 hover:underline"
        >
          {label}
        </Link>
      ))}
    </nav>
  </footer>
);

/**
 * Header, navigation and footer. `sidebar` puts the links down the left on wide screens.
 * `signOut` shows the button in the header, for people with no page of their own that has it.
 */
export function Layout({ items = [], sidebar, badges, signOut = items.length === 0 }) {
  const me = useMe();
  const name = me.data?.owner?.businessName ?? me.data?.name;
  return (
    // Leaves room for the action bar that some pages pin to the bottom of a phone.
    <div className="flex min-h-dvh flex-col has-[[data-action-bar]]:pb-24 md:has-[[data-action-bar]]:pb-0">
      <a
        href="#main"
        className="sr-only z-50 rounded-input bg-white p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <OfflineBanner />
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-2 md:px-6">
          <Link to="/" className="flex min-h-11 items-center" aria-label="Paani Alert home">
            <Logo />
          </Link>
          {!sidebar && items.length > 0 && (
            <nav aria-label="Main" className="hidden gap-1 lg:flex">
              <Links items={items} badges={badges} />
            </nav>
          )}
          <div className="flex min-w-0 items-center gap-3">
            {name && <span className="truncate text-small font-medium text-slate-700">{name}</span>}
            {signOut && me.data && (
              <Button small variant="quiet" icon={LogOut} onClick={() => api.logout()}>
                Sign out
              </Button>
            )}
          </div>
        </div>
        {items.length > 0 && <SmallNav items={items} badges={badges} />}
      </header>
      <div className="mx-auto flex w-full max-w-page flex-1 gap-6 px-4 py-6 md:px-6">
        {sidebar && (
          <nav aria-label="Main" className="hidden w-[220px] shrink-0 flex-col gap-1 lg:flex">
            <Links items={items} badges={badges} />
          </nav>
        )}
        <Page />
      </div>
      <Footer />
    </div>
  );
}

/** Page title with an optional line below it and an action on the right. */
export function PageHeader({ title, detail, action }) {
  useTitle(title);
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1>{title}</h1>
        {detail && <p className="text-slate-700">{detail}</p>}
      </div>
      {action}
    </div>
  );
}
