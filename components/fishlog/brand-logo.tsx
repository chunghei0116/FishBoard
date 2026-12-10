import { useId } from "react";

/**
 * Shared FishBoard brand mark synchronized with `public/favicon.svg` and `public/logo.svg`.
 */
export function FishboardLogo({
  size = 24,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const gradientId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0F2942" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="1.5"
      />
      <path
        d="M50 27.5C43 16.5 30 16.5 22 25.5L13 18.5L16 27.5L13 36.5L22 29.5C30 38.5 43 38.5 50 27.5Z"
        fill="#FFFFFF"
      />
      <circle cx="41.5" cy="26" r="2.2" fill="#1D4ED8" />
      <path
        d="M14 45.5Q23 41.5 32 45.5T50 45.5"
        stroke="#7DD3FC"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
