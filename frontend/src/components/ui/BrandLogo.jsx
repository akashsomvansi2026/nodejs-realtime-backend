import { APP_CONFIG } from '../../config/env.js';

export function BrandLogo({ size = 34, showText = true }) {
  return (
    <span className="brand-mark">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="brand-mark__icon"
      >
        <defs>
          <linearGradient id="pl-brand-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill="url(#pl-brand-grad)" />
        <path
          d="M8 19h4.5l2.5-6.5 4 12.5 2.7-6H28"
          stroke="#04131c"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && <span className="brand-mark__text">{APP_CONFIG.appName}</span>}
    </span>
  );
}
