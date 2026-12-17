import * as React from 'react';

interface CivicLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'civic' | 'admin' | 'glass';
}

const SIZE_MAP = {
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
} as const;

const VARIANT_MAP = {
  civic: 'ring-1 ring-[#1A3B2B]/25 shadow-sm',
  admin: 'ring-1 ring-white/25 shadow-sm',
  glass: 'ring-1 ring-white/25 shadow-md',
} as const;

/**
 * CivicSpaces brand mark: architectural civic dome & archway emblem.
 */
export function CivicLogo({
  className = '',
  size = 'md',
  variant = 'civic',
}: CivicLogoProps) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#1A3B2B] ${SIZE_MAP[size]} ${VARIANT_MAP[variant]} ${className}`}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/civicspaces-logo.jpg"
        alt=""
        className="w-full h-full object-cover"
      />
    </div>
  );
}
