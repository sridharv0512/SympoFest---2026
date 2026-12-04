import { CheckCircle2, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { downloadPassPdf } from '../lib/api.ts';
import type { RegistrationResponse, SymposiumConfig } from '../types/symposium.ts';

interface PassConfirmationCardProps {
  result: RegistrationResponse;
  config: SymposiumConfig;
  heading?: string;
  subtitle?: string;
}

export function PassConfirmationCard({
  result,
  config,
  heading = 'Registration Confirmed',
  subtitle = 'Your official SympoFest registration ID has been permanently issued. Download your QR-coded PDF pass below.',
}: PassConfirmationCardProps) {
  const { registration, qrDataUrl, downloadToken } = result;
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const formattedDate = new Date(
    registration.createdAt.includes('T')
      ? registration.createdAt
      : `${registration.createdAt.replace(' ', 'T')}Z`,
  ).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadPassPdf(registration.registrationCode, { downloadToken });
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to generate PDF pass right now.',
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden max-w-4xl mx-auto">
      {/* Navy Confirmation Banner */}
      <div className="bg-[#0B1F3A] text-white px-6 sm:px-8 py-6 border-b-4 border-[#F5A623]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFC857]">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{config.collegeName} · {config.symposiumName}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {heading}
            </h2>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed text-justify hyphens-auto">{subtitle}</p>
          </div>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{downloading ? 'Preparing PDF...' : 'Download PDF Pass'}</span>
          </button>
        </div>

        {downloadError && (
          <p role="alert" className="mt-3 text-xs text-red-300">
            {downloadError}
          </p>
        )}
      </div>

      {/* Registration ID + QR Code Row */}
      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center border-b border-slate-200 bg-[#F5F7FA]/60">
        <div className="md:col-span-8 space-y-2">
          <p className="text-xs font-semibold text-slate-500 tracking-wide">
            UNIQUE REGISTRATION ID
          </p>
          <p className="font-mono text-3xl sm:text-4xl font-bold text-[#0B1F3A] tabular-nums tracking-tight">
            {registration.registrationCode}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600 pt-1">
            <span>Status: <strong className="text-[#0B1F3A]">{registration.status.replace('_', ' ')}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Issued: {formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span>{registration.eventCategory}</span>
          </div>
        </div>

        <div className="md:col-span-4 flex flex-col items-start md:items-end">
          <div className="bg-white p-3 rounded-xl border border-slate-200 inline-flex flex-col items-center">
            <img
              src={qrDataUrl}
              alt={`QR code for registration ${registration.registrationCode}`}
              className="w-32 h-32"
            />
            <span className="font-mono text-xs text-slate-600 mt-1.5 tabular-nums">
              {registration.registrationCode}
            </span>
          </div>
        </div>
      </div>

      {/* Event & Participant Summary */}
      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] border-b border-slate-200 pb-2">
            Selected Event Details
          </h3>
          <dl className="space-y-2.5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Event Name</dt>
              <dd className="font-semibold text-[#0B1F3A]">{registration.eventTitle}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Schedule</dt>
              <dd className="text-slate-700">
                {registration.eventDateLabel} · {registration.eventTimeSlot}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Venue</dt>
              <dd className="text-slate-700">{registration.eventVenue}</dd>
            </div>
            {registration.teamName && (
              <div>
                <dt className="text-xs text-slate-500">Team Name</dt>
                <dd className="font-semibold text-[#0B1F3A]">{registration.teamName}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] border-b border-slate-200 pb-2">
            Participant Information
          </h3>
          <dl className="space-y-2.5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Full Name</dt>
              <dd className="font-semibold text-[#0B1F3A]">{registration.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email &amp; Mobile</dt>
              <dd className="text-slate-700 tabular-nums">
                {registration.email} · {registration.mobile}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Institution</dt>
              <dd className="text-slate-700">{registration.college}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Academic Profile</dt>
              <dd className="text-slate-700">
                {registration.department} · {registration.academicYear}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {registration.teamMembers.length > 0 && (
        <div className="px-6 sm:px-8 pb-6 sm:pb-8">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] border-b border-slate-200 pb-2 mb-3">
            Additional Team Members ({registration.teamMembers.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-4 font-medium">Name</th>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Department</th>
                  <th className="py-2 font-medium">Year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registration.teamMembers.map((member, index) => (
                  <tr key={index}>
                    <td className="py-2.5 pr-4 font-medium text-[#0B1F3A]">{member.name}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{member.email}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{member.department}</td>
                    <td className="py-2.5 text-slate-600">{member.year}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-[#F5F7FA] px-6 sm:px-8 py-4 border-t border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          {config.collegeName}, {config.location}
        </span>
        <span>
          {config.email} · {config.phone} · {config.website}
        </span>
      </div>
    </div>
  );
}
