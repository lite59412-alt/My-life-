import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck2,
  Mail,
  User,
} from 'lucide-react';
import {
  AuthUser,
  loginUser,
  validateLoginInput,
} from '../services/authService';

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateLoginInput(name, email);
    if (!check.valid) {
      setError(check.error || 'Please enter your name and valid Gmail address.');
      return;
    }
    setError(null);
    const user = loginUser(name, email);
    onLogin(user);
  };

  return (
    <div className="sapphire-backdrop flex min-h-dvh w-full items-center justify-center px-4 py-8 text-white sm:px-6">
      <div className="animate-tab-enter w-full max-w-md">
        {/* Brand Emblem & Heading */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="glow-pill-active flex h-16 w-16 items-center justify-center rounded-2xl text-white">
            <CalendarCheck2 className="h-8 w-8 stroke-[2.2]" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            MyLife Manager
          </h1>
          <p className="mt-1.5 max-w-xs text-sm text-sky-200/85">
            Plan your daily routines, notes, and udhaar tracker in one place.
          </p>
        </div>

        {/* Deep Sapphire Login Card */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-white">Welcome</h2>
            <p className="mt-0.5 text-xs text-sky-200/80">
              Enter your name and Gmail address to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Full Name Input */}
            <div>
              <label
                htmlFor="login-full-name"
                className="mb-1.5 block text-xs font-semibold text-sky-100"
              >
                Full Name
              </label>
              <div className="relative">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-cyan-300"
                />
                <input
                  id="login-full-name"
                  type="text"
                  required
                  autoComplete="name"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., Rahul Sharma"
                  className="min-h-[48px] w-full rounded-xl border border-sky-400/35 bg-[#07163E] pr-4 pl-11 text-sm font-medium text-white placeholder:text-sky-300/45 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Gmail Address Input */}
            <div>
              <label
                htmlFor="login-gmail"
                className="mb-1.5 block text-xs font-semibold text-sky-100"
              >
                Gmail Address
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-cyan-300"
                />
                <input
                  id="login-gmail"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="yourname@gmail.com"
                  className="min-h-[48px] w-full rounded-xl border border-sky-400/35 bg-[#07163E] pr-4 pl-11 text-sm font-medium text-white placeholder:text-sky-300/45 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Validation Error Message */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-amber-300/45 bg-amber-400/15 px-3.5 py-2.5 text-xs font-semibold text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>{error}</span>
              </div>
            )}

            {/* Continue / Login Primary CTA */}
            <button
              type="submit"
              className="glow-btn-primary mt-2 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-white transition-transform duration-150 active:scale-[0.98]"
            >
              <span>Continue</span>
              <ArrowRight className="h-4.5 w-4.5" />
            </button>
          </form>
        </section>

        {/* Quiet Single-Line Footer Note */}
        <p className="mt-5 text-center text-xs text-sky-200/70">
          Saved on your device · Routine, Notes &amp; Money ready
        </p>
      </div>
    </div>
  );
}
