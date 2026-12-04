import { ArrowRight, CheckCircle2, QrCode, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { SymposiumConfig, SymposiumEvent } from '../types/symposium.ts';
import { CountdownStrip } from './CountdownStrip.tsx';
import type { AppRoute } from './Navbar.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface HomeViewProps {
  config: SymposiumConfig;
  events: SymposiumEvent[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_symposium_auditorium_1796304620679.jpg';

export function HomeView({ config, events, loading, onNavigate }: HomeViewProps) {
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(events.map((ev) => ev.category)));
    return ['All', ...unique];
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (activeCategory === 'All') return events;
    return events.filter((ev) => ev.category === activeCategory);
  }, [events, activeCategory]);

  const totalOpenSeats = useMemo(
    () =>
      events
        .filter((e) => e.registrationOpen)
        .reduce((sum, e) => sum + e.spotsRemaining, 0),
    [events],
  );

  return (
    <div className="flex flex-col">
      {/* Hero Showcase */}
      <section className="bg-[#0B1F3A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-medium text-[#FFC857] tracking-wide">
                  {config.collegeName} · {config.location}
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-white leading-[1.08]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                    textWrap: 'balance',
                  }}
                >
                  SympoFest 2026: Engineering, Security &amp; Live Prototypes
                </h1>
                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl text-justify hyphens-auto">
                  Two days of collegiate engineering sprints, a 24-hour flagship hackathon, and a live Capture the Flag &amp; Bug Bounty arena. Register once to receive your permanent <span className="font-mono text-[#FFC857]">SYMP-2026</span> pass with instant QR-verified PDF confirmation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'register' })}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm sm:text-base font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC857]"
                >
                  <span>Register for SympoFest</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'events' })}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm sm:text-base font-medium text-white border border-white/25 hover:border-[#FFC857] hover:text-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore Events
                </button>
              </div>

              <div className="pt-4 border-t border-white/10 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">
                    {events.length || 5}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">Technical Tracks</div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#FFC857] tabular-nums">
                    {loading ? '—' : totalOpenSeats}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">Open Seats Left</div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">
                    24h
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">Flagship Sprint</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:min-h-[400px] rounded-xl overflow-hidden border border-white/15 bg-[#142D4E]">
                <ResilientImage
                  src={HERO_IMAGE}
                  alt="Silverton Institute of Technology SympoFest auditorium and engineering atrium"
                  fallbackTitle="Silverton Institute of Technology — SympoFest 2026"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/85 via-[#0B1F3A]/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#FFC857]">
                      Hosted at Silverton Main Campus
                    </p>
                    <p className="font-display text-base sm:text-lg font-semibold text-white">
                      {config.eventDatesLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'lookup' })}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white hover:text-[#FFC857] underline underline-offset-4 cursor-pointer self-start sm:self-auto"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retrieve Existing Pass</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Countdown & Announcements */}
      <CountdownStrip config={config} />

      {/* Featured & Upcoming Events */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#B45309] tracking-wide">
              SympoFest 2026 Schedule
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Flagship Tracks &amp; Curated Competitions
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed text-justify hyphens-auto">
              Select a track to inspect participation rules, team size limits, and live seat availability before registering.
            </p>
          </div>

          {/* Interactive Category Filter */}
          <div
            role="tablist"
            aria-label="Filter events by category"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/75 rounded-lg self-start md:self-auto"
          >
            {categories.map((cat) => {
              const selected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-700 hover:text-[#0B1F3A]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/9] bg-slate-200" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                  <div className="h-6 bg-slate-200 rounded w-3/4" />
                  <div className="h-12 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
            {filteredEvents.map((event, idx) => {
              const isFlagshipSpan =
                activeCategory === 'All' && idx < 2 ? 'md:col-span-3' : 'md:col-span-2';
              const teamLabel = event.isTeamEvent
                ? event.minTeamSize === event.maxTeamSize
                  ? `Team of ${event.minTeamSize}`
                  : `Team of ${event.minTeamSize}–${event.maxTeamSize}`
                : 'Individual';
              const isFull = event.spotsRemaining <= 0;
              const canRegister = event.registrationOpen && !isFull;

              return (
                <article
                  key={event.id}
                  className={`${isFlagshipSpan} bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5`}
                >
                  <div className="aspect-[16/9] bg-[#142D4E] overflow-hidden">
                    <ResilientImage
                      src={event.imageUrl}
                      alt={event.title}
                      fallbackTitle={event.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
                        <span className="text-[#0B1F3A] font-semibold">{event.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{teamLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {isFull
                            ? 'Capacity Full'
                            : `${event.spotsRemaining} of ${event.maxCapacity} spots open`}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-bold text-[#0B1F3A] leading-snug">
                        {event.title}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed text-justify hyphens-auto">
                        {event.shortDescription}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 space-y-4">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                        <span>{event.eventDateLabel}</span>
                        <span className="font-medium text-slate-700">{event.prizePool}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ page: 'event-detail', slug: event.slug })
                          }
                          className="flex-1 py-2.5 px-4 text-xs sm:text-sm font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          disabled={!canRegister}
                          onClick={() =>
                            onNavigate({ page: 'register', eventId: event.id })
                          }
                          className={`flex-1 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            canRegister
                              ? 'bg-[#F5A623] hover:bg-[#FFC857] text-[#0B1F3A] cursor-pointer'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {!event.registrationOpen
                            ? 'Closed'
                            : isFull
                              ? 'Full'
                              : 'Register'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Editorial 3-Step Registration Process */}
      <section className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
                Instant Registration &amp; QR Pass Verification
              </h2>
              <p className="text-sm text-slate-600 text-justify hyphens-auto">
                Every verified registration receives a permanent identifier and downloadable official pass.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'lookup' })}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F3A] hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
              <span>Already registered? Look up your pass</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8">
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                01. Choose Your Track
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed text-justify hyphens-auto">
                Review event rules, team size guidelines, and live remaining seats across our 24-Hour Hackathon, CTF &amp; Bug Bounty, or specialist tracks.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                02. Receive Unique ID
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed text-justify hyphens-auto">
                Submit participant and team details once. Our server atomically assigns a permanent <span className="font-mono text-[#0B1F3A]">SYMP-2026-0001</span> format identifier and blocks duplicate entries.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                03. Download PDF Pass
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed text-justify hyphens-auto">
                Download your Silverton Institute of Technology PDF confirmation pass with embedded QR code immediately, or re-download anytime via Pass Lookup.
              </p>
            </div>
          </div>

          <div className="mt-10 bg-[#0B1F3A] text-white rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FFC857]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Open to All Engineering &amp; Technology Institutions</span>
              </div>
              <p className="font-display text-lg sm:text-xl font-bold text-white">
                Ready to reserve your spot at SympoFest 2026?
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'register' })}
              className="px-6 py-3 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Registration
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
