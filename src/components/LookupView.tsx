import { AlertCircle, Loader2, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, lookupRegistration } from '../lib/api.ts';
import type { RegistrationResponse, SymposiumConfig } from '../types/symposium.ts';
import { PassConfirmationCard } from './PassConfirmationCard.tsx';

interface LookupViewProps {
  config: SymposiumConfig;
  initialCode?: string;
}

export function LookupView({ config, initialCode }: LookupViewProps) {
  const [registrationCode, setRegistrationCode] = useState(initialCode || '');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegistrationResponse | null>(null);

  useEffect(() => {
    if (initialCode) {
      setRegistrationCode(initialCode);
    }
  }, [initialCode]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await lookupRegistration(registrationCode.trim().toUpperCase(), email.trim());
      setResult(response);
    } catch (err) {
      setResult(null);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to verify registration pass. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-[#B45309] tracking-wide">
          {config.collegeName} · Pass Verification
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
          Registration ID Lookup
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed text-justify hyphens-auto">
          Enter your permanent <span className="font-mono text-[#0B1F3A]">SYMP-2026-XXXX</span> registration ID and registered email address to inspect your QR pass or re-download your PDF confirmation.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
      >
        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-4 flex items-start gap-3 text-sm"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="lookup-code" className="block text-xs font-semibold text-slate-700">
              Registration ID *
            </label>
            <input
              id="lookup-code"
              type="text"
              required
              value={registrationCode}
              onChange={(e) => setRegistrationCode(e.target.value.toUpperCase())}
              placeholder="SYMP-2026-0001"
              className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="lookup-email" className="block text-xs font-semibold text-slate-700">
              Registered Email Address *
            </label>
            <input
              id="lookup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu.in"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{loading ? 'Verifying...' : 'Verify & Retrieve Pass'}</span>
          </button>
        </div>
      </form>

      {result && (
        <PassConfirmationCard
          result={result}
          config={config}
          heading="Verified SympoFest Pass"
          subtitle="Registration record verified. Download your official Silverton Institute of Technology PDF confirmation below."
        />
      )}
    </div>
  );
}
