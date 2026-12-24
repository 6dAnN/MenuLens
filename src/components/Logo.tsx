export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <defs>
        <linearGradient id="ml-g" x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor="#F7B733" />
          <stop offset="100%" stopColor="#E2571E" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#ml-g)" />
      <path
        d="M13 34 V16.5 L20 27.5 L24 20.8 L28 27.5 L35 16.5 V34"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
