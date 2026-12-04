import { Calendar, MapPin, Megaphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SymposiumConfig } from '../types/symposium.ts';

interface CountdownStripProps {
  config: SymposiumConfig;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  completed: boolean;
}

function calculateRemaining(targetIso: string): TimeRemaining {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, completed: false };
  }
  const diff = targetMs - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, completed: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, completed: false };
}

export function CountdownStrip({ config }: CountdownStripProps) {
  const [remaining, setRemaining] = useState<TimeRemaining>(() =>
    calculateRemaining(config.targetDateIso),
  );

  useEffect(() => {
    setRemaining(calculateRemaining(config.targetDateIso));
    const timer = window.setInterval(() => {
      setRemaining(calculateRemaining(config.targetDateIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.targetDateIso]);

  const segments = [
    { label: 'Days', value: remaining.days },
    { label: 'Hours', value: remaining.hours },
    { label: 'Minutes', value: remaining.minutes },
    { label: 'Seconds', value: remaining.seconds },
  ];

  return (
    <section aria-label="Event Countdown and Announcements" className="bg-[#142D4E] text-white border-y border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Announcement & Venue Info */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Megaphone className="w-4 h-4 text-[#F5A623] mt-1 shrink-0" aria-hidden="true" />
              <p className="text-sm sm:text-base text-slate-100 leading-relaxed text-justify hyphens-auto">
                {config.announcementText}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-slate-300 pl-6.5">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#FFC857]" aria-hidden="true" />
                <span>{config.eventDatesLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#FFC857]" aria-hidden="true" />
                <span>{config.symposiumVenue}</span>
              </span>
            </div>
          </div>

          {/* Live Tabular Countdown */}
          <div className="lg:col-span-5">
            {remaining.completed ? (
              <div className="bg-[#0B1F3A] border border-white/15 rounded-xl px-5 py-4 text-center">
                <p className="font-display text-base font-semibold text-[#FFC857]">
                  SympoFest 2026 is Underway
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Check in at the Anna Nagar campus desk with your QR Registration Pass.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                {segments.map((seg) => (
                  <div
                    key={seg.label}
                    className="bg-[#0B1F3A] border border-white/15 rounded-xl px-2.5 py-3 text-center"
                  >
                    <div className="font-mono text-2xl sm:text-3xl font-bold text-[#FFC857] tabular-nums leading-none">
                      {String(seg.value).padStart(2, '0')}
                    </div>
                    <div className="text-xs text-slate-300 mt-1.5 font-medium">
                      {seg.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
