import * as React from 'react';

interface CivicLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'civic' | 'admin' | 'glass';
}

const SIZE_MAP = {
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
} as const;

const ICON_SIZE_MAP = {
  sm: 'w-5 h-5',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
} as const;

const VARIANT_MAP = {
  civic:
    'bg-gradient-to-br from-[#1A3B2B] via-[#173326] to-[#0F241A] ring-1 ring-[#1A3B2B]/15 shadow-sm',
  admin:
    'bg-gradient-to-br from-[#18283E] via-[#1F3552] to-[#132033] ring-1 ring-white/15 shadow-sm',
  glass:
    'bg-white/10 border border-white/20 backdrop-blur-xs shadow-sm',
} as const;

/**
 * Custom CivicSpaces brand mark: architectural civic hall dome & portico emblem.
 */
export function CivicLogo({
  className = '',
  size = 'md',
  variant = 'civic',
}: CivicLogoProps) {
  const accentColor = variant === 'admin' ? '#F4A688' : '#9DD4AE';

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${SIZE_MAP[size]} ${VARIANT_MAP[variant]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={ICON_SIZE_MAP[size]}
      >
        {/* Pediment / Arch Roof */}
        <path
          d="M5 13L16 5L27 13"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Crown Accent */}
        <circle cx="16" cy="9.5" r="1.6" fill={accentColor} />
        {/* Architrave Bar */}
        <path
          d="M7 14.5H25"
          stroke={accentColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Three Civic Columns */}
        <path
          d="M10 17.5V24.5M16 17.5V24.5M22 17.5V24.5"
          stroke="white"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Plinth Base */}
        <path
          d="M5.5 26.5H26.5"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
