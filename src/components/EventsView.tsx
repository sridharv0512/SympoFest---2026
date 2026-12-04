import { ArrowLeft, Calendar, CheckCircle2, Clock, MapPin, Trophy, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { SymposiumEvent } from '../types/symposium.ts';
import type { AppRoute } from './Navbar.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface EventsListViewProps {
  events: SymposiumEvent[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function EventsListView({ events, loading, onNavigate }: EventsListViewProps) {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [formatFilter, setFormatFilter] = useState<'all' | 'team' | 'individual'>('all');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(events.map((e) => e.category)))],
    [events],
  );

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (categoryFilter !== 'All' && ev.category !== categoryFilter) return false;
      if (formatFilter === 'team' && !ev.isTeamEvent) return false;
      if (formatFilter === 'individual' && ev.isTeamEvent) return false;
      return true;
    });
  }, [events, categoryFilter, formatFilter]);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="space-y-3 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-[#B45309] tracking-wide">
          Silverton Institute of Technology · SympoFest
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
          Symposium Events Directory
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed text-justify hyphens-auto">
          Inspect full schedules, participation guidelines, and real-time registration capacity for every SympoFest technical event.
        </p>

        <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/75 rounded-lg self-start">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-200/75 rounded-lg self-start">
            {[
              { id: 'all', label: 'All Formats' },
              { id: 'team', label: 'Team Events' },
              { id: 'individual', label: 'Individual' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormatFilter(opt.id as 'all' | 'team' | 'individual')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  formatFilter === opt.id
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#0B1F3A]">
            No events match the selected filters
          </p>
          <p className="text-sm text-slate-600">
            Reset category or format filters to browse all SympoFest competitions.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              setFormatFilter('all');
            }}
            className="px-4 py-2 text-sm font-semibold bg-[#0B1F3A] text-white rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((event) => {
            const teamLabel = event.isTeamEvent
              ? event.minTeamSize === event.maxTeamSize
                ? `Team of ${event.minTeamSize}`
                : `Team of ${event.minTeamSize}–${event.maxTeamSize}`
              : 'Individual Entry';
            const isFull = event.spotsRemaining <= 0;
            const canRegister = event.registrationOpen && !isFull;

            return (
              <article
                key={event.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-56 lg:w-64 shrink-0 aspect-[16/10] sm:aspect-auto bg-[#142D4E]">
                  <ResilientImage
                    src={event.imageUrl}
                    alt={event.title}
                    fallbackTitle={event.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-[#0B1F3A]">{event.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{teamLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {isFull
                          ? 'Full'
                          : `${event.spotsRemaining} / ${event.maxCapacity} seats open`}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                      {event.title}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed text-justify hyphens-auto">
                      {event.shortDescription}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="text-xs text-slate-600 space-y-1">
                      <p>{event.eventDateLabel} · {event.timeSlot}</p>
                      <p className="text-slate-500">{event.venue} · {event.prizePool}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'event-detail', slug: event.slug })}
                        className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Guidelines &amp; Details
                      </button>
                      <button
                        type="button"
                        disabled={!canRegister}
                        onClick={() => onNavigate({ page: 'register', eventId: event.id })}
                        className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          canRegister
                            ? 'bg-[#F5A623] hover:bg-[#FFC857] text-[#0B1F3A] cursor-pointer'
                            : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!event.registrationOpen
                          ? 'Registration Closed'
                          : isFull
                            ? 'Capacity Full'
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
    </div>
  );
}

interface EventDetailViewProps {
  event: SymposiumEvent | null;
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function EventDetailView({ event, loading, onNavigate }: EventDetailViewProps) {
  if (loading) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-72 bg-slate-200 rounded-xl animate-pulse" />
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto w-full px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">Event Not Found</h1>
        <p className="text-sm text-slate-600">
          The requested SympoFest event could not be located.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'events' })}
          className="px-5 py-2.5 text-sm font-semibold bg-[#0B1F3A] text-white rounded-lg cursor-pointer"
        >
          Back to All Events
        </button>
      </div>
    );
  }

  const isFull = event.spotsRemaining <= 0;
  const canRegister = event.registrationOpen && !isFull;
  const teamLabel = event.isTeamEvent
    ? event.minTeamSize === event.maxTeamSize
      ? `${event.minTeamSize} Members Per Team`
      : `${event.minTeamSize}–${event.maxTeamSize} Members Per Team`
    : 'Individual Participation';

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'events' })}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B1F3A] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>All SympoFest Events</span>
      </button>

      {/* Event Header Banner */}
      <div className="bg-[#0B1F3A] text-white rounded-xl overflow-hidden border border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#FFC857]">
                <span>{event.category}</span>
                <span aria-hidden="true">·</span>
                <span>{teamLabel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {!event.registrationOpen
                    ? 'Registration Closed'
                    : isFull
                      ? 'Capacity Full'
                      : `${event.spotsRemaining} of ${event.maxCapacity} Spots Open`}
                </span>
              </div>

              <h1
                className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                {event.title}
              </h1>

              <p className="text-base text-slate-200 leading-relaxed max-w-2xl text-justify hyphens-auto">
                {event.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={!canRegister}
                onClick={() => onNavigate({ page: 'register', eventId: event.id })}
                className={`px-6 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  canRegister
                    ? 'bg-[#F5A623] hover:bg-[#FFC857] text-[#0B1F3A] cursor-pointer'
                    : 'bg-slate-600 text-slate-300 cursor-not-allowed'
                }`}
              >
                {!event.registrationOpen
                  ? 'Registration Currently Closed'
                  : isFull
                    ? 'Maximum Capacity Reached'
                    : 'Register for This Event'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'lookup' })}
                className="px-4 py-3 text-sm font-medium text-slate-200 hover:text-[#FFC857] transition-colors cursor-pointer"
              >
                Check Existing Pass
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-[#142D4E]">
            <ResilientImage
              src={event.imageUrl}
              alt={event.title}
              fallbackTitle={event.title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Key Logistics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Calendar className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
            <span>Date</span>
          </div>
          <p className="text-sm font-semibold text-[#0B1F3A]">{event.eventDateLabel}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Clock className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
            <span>Time Window</span>
          </div>
          <p className="text-sm font-semibold text-[#0B1F3A] tabular-nums">{event.timeSlot}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <MapPin className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
            <span>Campus Venue</span>
          </div>
          <p className="text-sm font-semibold text-[#0B1F3A]">{event.venue}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Trophy className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
            <span>Awards &amp; Recognition</span>
          </div>
          <p className="text-sm font-semibold text-[#0B1F3A]">{event.prizePool}</p>
        </div>
      </div>

      {/* Overview, Guidelines & Judging Criteria */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
              Event Overview
            </h2>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed text-justify hyphens-auto">
              {event.fullDescription}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
              Participation Guidelines
            </h2>
            <ul className="space-y-3">
              {event.guidelines.map((rule, index) => (
                <li key={index} className="flex items-start gap-3 text-sm sm:text-base text-slate-700">
                  <CheckCircle2
                    className="w-4 h-4 text-[#F5A623] mt-1 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-justify hyphens-auto">{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
              Evaluation &amp; Judging Rubric
            </h2>
            <ul className="divide-y divide-slate-100">
              {event.judgingCriteria.map((criterion, index) => (
                <li
                  key={index}
                  className="py-3 first:pt-0 last:pb-0 text-sm text-slate-700 flex items-center justify-between gap-3"
                >
                  <span>{criterion}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#142D4E] text-white rounded-xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#FFC857]">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Team &amp; Capacity Summary</span>
            </div>
            <div className="space-y-2 text-sm text-slate-200">
              <p>Format: {teamLabel}</p>
              <p className="tabular-nums">
                Registered: {event.registeredCount} / {event.maxCapacity} slots filled
              </p>
              <p>
                Pass Issuance: Instant <span className="font-mono text-[#FFC857]">SYMP-2026</span> ID and PDF confirmation upon submission.
              </p>
            </div>
            {canRegister && (
              <button
                type="button"
                onClick={() => onNavigate({ page: 'register', eventId: event.id })}
                className="w-full py-3 px-4 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors cursor-pointer"
              >
                Proceed to Registration
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
