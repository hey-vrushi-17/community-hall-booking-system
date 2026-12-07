'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldAlert,
  Lock,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';

interface AdminLoginClientProps {
  demoEnabled: boolean;
}

export function AdminLoginClient({ demoEnabled }: AdminLoginClientProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState(demoEnabled ? 'admin@civic.example' : '');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSuccessRedirect = () => {
    setIsSuccess(true);
    setTimeout(() => {
      router.push('/admin');
      router.refresh();
    }, 850);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to authenticate administrator session.');
        setIsLoading(false);
        return;
      }

      handleSuccessRedirect();
    } catch {
      setError('Network error while authenticating administrator credentials.');
      setIsLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoAdmin: true }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Demo sign-in failed.');
        setIsLoading(false);
        return;
      }

      handleSuccessRedirect();
    } catch {
      setError('Network error during demo administrator authentication.');
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="civic-card p-8 sm:p-10 bg-white border border-[#E5DFD5] rounded-2xl shadow-lg text-center space-y-5 animate-welcome-pop">
        <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-[#1A3B2B]/15 animate-welcome-ripple" />
          <div className="w-14 h-14 rounded-full bg-[#1A3B2B] text-white flex items-center justify-center shadow-md relative z-10">
            <CheckCircle2 className="w-7 h-7 text-[#9DD4AE]" />
          </div>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-[#1C1917]">Access Granted</h2>
          <p className="text-xs text-[#615B52]">
            Welcome back. Loading Facilities Administration Portal…
          </p>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#F2EDE4] overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[#18283E] via-[#1A3B2B] to-[#C85A32] animate-welcome-progress" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-welcome-fade-up">
      <div className="civic-card p-6 sm:p-8 bg-white/95 backdrop-blur-xs border border-[#E5DFD5] rounded-2xl shadow-lg shadow-[#18283E]/[0.06] space-y-6 transition-shadow duration-300 hover:shadow-xl hover:shadow-[#18283E]/[0.08]">
        {/* Header with animated shield icon */}
        <div className="text-center space-y-2.5">
          <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-[#C85A32]/20 animate-welcome-ripple" />
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#18283E] to-[#263F61] text-white flex items-center justify-center shadow-md relative z-10 animate-welcome-pop">
              <ShieldAlert className="w-6 h-6 text-[#F4A688]" />
            </div>
          </div>
          <h1 className="text-xl font-bold text-[#1C1917] tracking-tight">
            Facilities Administration Sign In
          </h1>
          <p className="text-xs text-[#615B52]">
            Restricted to authorized Administrator account only.
          </p>
        </div>

        {error && (
          <Alert variant="error" className="text-xs animate-welcome-fade-up">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-xs font-semibold text-[#1C1917]">
              Administrator Email Address
            </label>
            <div className="relative group">
              <Mail className="w-4 h-4 text-[#8A8275] group-focus-within:text-[#18283E] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter administrator email"
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] placeholder:text-[#9C9488] transition-all duration-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#18283E]/20 focus:border-[#18283E]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-xs font-semibold text-[#1C1917]">
              Password
            </label>
            <div className="relative group">
              <Lock className="w-4 h-4 text-[#8A8275] group-focus-within:text-[#18283E] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-xs pl-9 pr-9 py-2.5 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] placeholder:text-[#9C9488] transition-all duration-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#18283E]/20 focus:border-[#18283E]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8275] hover:text-[#1C1917] transition-colors p-0.5 rounded"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={isLoading}
            className="w-full text-xs py-2.5 rounded-lg gap-2 bg-[#18283E] hover:bg-[#1E3350] text-white shadow-sm hover:shadow-md transition-all duration-200 group"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Verifying Credentials...</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Sign In to Admin Portal</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </>
            )}
          </Button>
        </form>

        {demoEnabled && (
          <div className="border-t border-[#E5DFD5] pt-5 space-y-3">
            <span className="text-[11px] font-semibold text-[#8A8275] uppercase tracking-wider block text-center">
              Development &amp; Local Preview Access
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDemoLogin}
              disabled={isLoading}
              className="w-full text-xs gap-2 text-[#1A3B2B] hover:bg-[#EBF3EE] border-[#CDE3D5] transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#1A3B2B]" />
              <span>Sign In as Demo Administrator (Dev Only)</span>
            </Button>
          </div>
        )}

        <div className="border-t border-[#E5DFD5] pt-4 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs text-[#615B52] hover:text-[#18283E] hover:underline transition-colors"
          >
            ← Return to Public Community Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
