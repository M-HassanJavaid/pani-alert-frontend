export function Mark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0">
      <rect width="48" height="48" rx="12" className="fill-navy-900" />
      <path
        className="fill-aqua-400"
        fillRule="evenodd"
        d="M15 40V22C15 15 20 11 25 6c5 5 11 10 11 17a10.500 10.500 0 0 1-15.500 9.300V40Zm10.500-11.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11Z"
      />
    </svg>
  );
}

export const Logo = () => (
  <span className="inline-flex items-center gap-2.5 font-display text-h2 font-bold whitespace-nowrap">
    <Mark />
    <span>
      Paani <span className="text-tide-600">Alert</span>
    </span>
  </span>
);
