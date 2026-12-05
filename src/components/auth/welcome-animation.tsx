'use client';

import * as React from 'react';
import { CheckCircle2, Landmark, Sparkles, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface WelcomeOverlayProps {
  userName?: string | null;
  title?: string;
  subtitle?: string;
  durationMs?: number;
  onComplete: () => void;
}

export function WelcomeOverlay({
  userName,
  title,
  subtitle = 'Taking you to your CivicSpaces dashboard…',
  durationMs = 1700,
  onComplete,
}: WelcomeOverlayProps) {
  const completedRef = React.useRef(false);

  const triggerComplete = React.useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  React.useEffect(() => {
    const timer = window.setTimeout(triggerComplete, durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs, triggerComplete]);

  const cleanName = userName?.trim();
  const heading = title || (cleanName ? `Welcome, ${cleanName}!` : 'Welcome to CivicSpaces!');

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#0F241A]/70 backdrop-blur-md animate-in fade-in duration-300"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-gradient-to-br from-[#132B20] via-[#1A3B2B] to-[#26533D] text-white p-8 sm:p-10 border border-[#F59E0B]/40 shadow-[0_28px_70px_rgba(7,20,14,0.65),0_0_45px_rgba(245,158,11,0.18)] text-center overflow-hidden animate-welcome-pop">
        {/* Ambient Decorative Glows */}
        <div className="absolute -top-16 -right-16 w-44 h-44 rounded-full bg-[#F59E0B]/20 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-[#34D399]/18 blur-2xl pointer-events-none" />

        {/* Floating Sparkles */}
        <Sparkles
          className="w-5 h-5 text-[#FDE68A] absolute top-6 left-7 animate-welcome-sparkle pointer-events-none"
          style={{ animationDelay: '0s' }}
        />
        <Sparkles
          className="w-4 h-4 text-[#F59E0B] absolute top-10 right-8 animate-welcome-sparkle pointer-events-none"
          style={{ animationDelay: '0.6s' }}
        />
        <Sparkles
          className="w-4 h-4 text-[#9DD4AE] absolute bottom-12 left-9 animate-welcome-sparkle pointer-events-none"
          style={{ animationDelay: '1.1s' }}
        />

        {/* Animated Crest with Concentric Ripple */}
        <div className="relative mx-auto w-20 h-20 mb-6 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-[#F59E0B]/55 animate-welcome-ripple" />
          <span
            className="absolute inset-0 rounded-full border border-[#9DD4AE]/45 animate-welcome-ripple"
            style={{ animationDelay: '0.5s' }}
          />
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#C85A32] text-white flex items-center justify-center shadow-[0_8px_24px_rgba(245,158,11,0.45)] animate-welcome-float">
            <Landmark className="w-8 h-8" />
            <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#132B20] border border-[#9DD4AE]/60 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-[#9DD4AE]" />
            </span>
          </div>
        </div>

        {/* Welcome Text */}
        <div className="relative z-10 space-y-2.5 animate-welcome-fade-up" style={{ animationDelay: '120ms' }}>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#F59E0B]/35 text-[#FDE68A] text-[11px] font-semibold uppercase tracking-wider">
            <span>Signed In Successfully</span>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {heading}
          </h2>

          <p className="text-xs sm:text-sm text-[#D1E7DC] leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Progress Bar & Continue Button */}
        <div className="relative z-10 mt-6 space-y-4">
          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#9DD4AE] via-[#FDE68A] to-[#F59E0B] animate-welcome-progress"
              style={{ animationDuration: `${durationMs}ms` }}
            />
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={triggerComplete}
            className="text-xs text-[#FDE68A] hover:text-white hover:bg-white/10 gap-1"
          >
            <span>Continue now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
