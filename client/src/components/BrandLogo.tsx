export function BrandLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="prh-brand-bg"
          x1="6"
          y1="6"
          x2="58"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#prh-brand-bg)" />
      <path
        d="M32 13C38.5 19.5 41 27.5 41 35.5L36.5 40H27.5L23 35.5C23 27.5 25.5 19.5 32 13Z"
        fill="#FFFFFF"
      />
      <path d="M23 32L16.5 38.5L23 40.5V32Z" fill="#BFDBFE" />
      <path d="M41 32L47.5 38.5L41 40.5V32Z" fill="#BFDBFE" />
      <circle cx="32" cy="27.5" r="3.6" fill="#2563EB" />
      <path d="M28.5 43.5H35.5L32 51.5L28.5 43.5Z" fill="#FBBF24" />
    </svg>
  );
}
