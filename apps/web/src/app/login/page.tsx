'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, BarChart3, Lock, Moon, ShieldCheck, Sun, User, Users } from 'lucide-react';
import type { AuthUser } from '@dfbridge/shared-types';
import { Button, Card, Input } from '@dfbridge/ui';
import { useTheme } from '@/components/providers';
import { apiFetch, ApiError } from '@/lib/api-client';

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch<{ user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      router.replace('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to connect to authentication server');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-x-hidden bg-[var(--ft-canvas)] px-4 py-5 sm:px-8 sm:py-6 lg:px-12 xl:px-16">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            style={{ borderRadius: 'var(--ft-radius-sm)' }}
            className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center bg-[var(--ft-primary)] text-xs sm:text-sm font-bold text-[var(--ft-on-primary)] shadow-[var(--ft-card-shadow)]"
          >
            DF
          </div>
          <div className="min-w-0">
            <div
              style={{ fontFamily: 'var(--ft-font-heading)' }}
              className="truncate text-sm font-bold tracking-tight text-[var(--ft-text)] sm:text-base"
            >
              DemandFlow Bridge 2.0
            </div>
            <div className="truncate text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--ft-accent)]">
              Enterprise Platform
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          style={{ borderRadius: 'var(--ft-radius-sm)' }}
          className="ft-surface inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[var(--ft-text-muted)] transition-colors hover:text-[var(--ft-text)] cursor-pointer"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-[var(--ft-secondary)]" />
          ) : (
            <Moon className="h-4 w-4 text-[var(--ft-primary)]" />
          )}
          <span className="capitalize">{theme}</span>
        </button>
      </header>

      {/* Main Responsive Workspace (Centered single card on mobile/tablet, full-width split on lg+) */}
      <main className="mx-auto my-auto grid w-full max-w-7xl min-w-0 grid-cols-1 items-center gap-8 py-6 lg:grid-cols-12 lg:gap-12">
        {/* Left Enterprise Context Panel (visible on lg+ to utilize wide screens) */}
        <section className="hidden lg:col-span-7 lg:flex lg:flex-col lg:gap-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--ft-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--ft-accent)]">
              Unified Operations &amp; Workforce Suite
            </span>
            <h1
              style={{ fontFamily: 'var(--ft-font-heading)' }}
              className="text-3xl font-bold leading-tight tracking-tight text-[var(--ft-text)] xl:text-4xl"
            >
              One workspace for HRMS, Sales CRM, Campaigns &amp; Revenue.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[var(--ft-text-muted)]">
              Sign in with your organization credentials. Role-based permissions, shift-aware
              attendance, payroll, and client delivery workflows are enforced automatically.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="mb-3 flex h-9 w-9 items-center justify-center bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]"
              >
                <Users className="h-4 w-4" />
              </div>
              <div className="text-xs font-bold text-[var(--ft-text)]">HRMS &amp; Payroll</div>
              <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                Employees, biometric attendance, shifts, leaves &amp; payslips.
              </p>
            </Card>

            <Card className="p-4">
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="mb-3 flex h-9 w-9 items-center justify-center bg-[var(--ft-secondary-soft)] text-[var(--ft-secondary)]"
              >
                <BarChart3 className="h-4 w-4" />
              </div>
              <div className="text-xs font-bold text-[var(--ft-text)]">Sales &amp; Delivery</div>
              <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                Prospects, client conversion, campaigns, QA &amp; revenue.
              </p>
            </Card>

            <Card className="p-4">
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="mb-3 flex h-9 w-9 items-center justify-center bg-[var(--ft-primary-soft)] text-[var(--ft-text)]"
              >
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="text-xs font-bold text-[var(--ft-text)]">RBAC &amp; Audit</div>
              <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                19 canonical roles, IP allowlists &amp; immutable audit logs.
              </p>
            </Card>
          </div>
        </section>

        {/* Right Sign In Card (420px on desktop, full width on mobile) */}
        <section className="flex w-full min-w-0 justify-center lg:col-span-5 lg:justify-end">
          <Card className="w-full max-w-[420px] min-w-0 p-5 sm:p-8">
            <div className="mb-6">
              <h2
                style={{ fontFamily: 'var(--ft-font-heading)' }}
                className="text-xl font-bold tracking-tight text-[var(--ft-text)]"
              >
                Sign in to your account
              </h2>
              <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                Enter your DemandFlow Bridge credentials to continue.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="mb-5 flex items-center gap-2.5 border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-5">
              <Input
                id="login-username"
                name="username"
                label="Username or Email"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username or email"
                className="h-11"
                leftIcon={<User className="h-4 w-4" />}
              />

              <Input
                id="login-password"
                name="password"
                label="Password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-11"
                leftIcon={<Lock className="h-4 w-4" />}
              />

              <Button type="submit" size="lg" disabled={loading} className="mt-2 h-11 w-full text-sm">
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ft-text-muted)]">
        <span>DemandFlow Bridge 2.0</span>
        <span>Secure Session • Cookie + CSRF Protected</span>
      </footer>
    </div>
  );
}
