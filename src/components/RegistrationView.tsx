import { AlertCircle, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ApiError, submitRegistration } from '../lib/api.ts';
import type {
  AcademicYear,
  RegistrationResponse,
  SymposiumConfig,
  SymposiumEvent,
  TeamMember,
} from '../types/symposium.ts';
import type { AppRoute } from './Navbar.tsx';
import { PassConfirmationCard } from './PassConfirmationCard.tsx';

interface RegistrationViewProps {
  events: SymposiumEvent[];
  config: SymposiumConfig;
  initialEventId?: number;
  onRegistrationCreated: () => void;
  onNavigate: (route: AppRoute) => void;
}

const ACADEMIC_YEARS: AcademicYear[] = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Postgraduate',
];

function createEmptyMember(): TeamMember {
  return {
    name: '',
    email: '',
    department: '',
    year: '2nd Year',
  };
}

export function RegistrationView({
  events,
  config,
  initialEventId,
  onRegistrationCreated,
  onNavigate,
}: RegistrationViewProps) {
  const defaultEvent = useMemo(() => {
    if (initialEventId) {
      const found = events.find((e) => e.id === initialEventId);
      if (found) return found;
    }
    return events.find((e) => e.registrationOpen && e.spotsRemaining > 0) || events[0];
  }, [events, initialEventId]);

  const [selectedEventId, setSelectedEventId] = useState<number>(defaultEvent?.id || 0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState<AcademicYear>('3rd Year');
  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    message: string;
    existingCode?: string;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<RegistrationResponse | null>(null);

  useEffect(() => {
    if (initialEventId && events.some((e) => e.id === initialEventId)) {
      setSelectedEventId(initialEventId);
    } else if (!selectedEventId && defaultEvent) {
      setSelectedEventId(defaultEvent.id);
    }
  }, [initialEventId, defaultEvent, events, selectedEventId]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || null,
    [events, selectedEventId],
  );

  // Sync team member rows automatically when switching events
  useEffect(() => {
    if (!selectedEvent) return;
    if (!selectedEvent.isTeamEvent) {
      setTeamMembers([]);
      setTeamName('');
      return;
    }
    const minExtra = Math.max(0, selectedEvent.minTeamSize - 1);
    const maxExtra = Math.max(0, selectedEvent.maxTeamSize - 1);
    setTeamMembers((prev) => {
      const trimmed = prev.slice(0, maxExtra);
      while (trimmed.length < minExtra) {
        trimmed.push(createEmptyMember());
      }
      return trimmed;
    });
  }, [selectedEvent]);

  const minExtraMembers = selectedEvent?.isTeamEvent
    ? Math.max(0, selectedEvent.minTeamSize - 1)
    : 0;
  const maxExtraMembers = selectedEvent?.isTeamEvent
    ? Math.max(0, selectedEvent.maxTeamSize - 1)
    : 0;

  const updateMemberField = <K extends keyof TeamMember>(
    index: number,
    field: K,
    value: TeamMember[K],
  ) => {
    setTeamMembers((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: value } : m)),
    );
  };

  const handleAddMember = () => {
    if (teamMembers.length < maxExtraMembers) {
      setTeamMembers((prev) => [...prev, createEmptyMember()]);
    }
  };

  const handleRemoveMember = (index: number) => {
    if (teamMembers.length > minExtraMembers) {
      setTeamMembers((prev) => prev.filter((_, idx) => idx !== index));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedEvent) {
      setError({ message: 'Please select an event to register for.' });
      return;
    }
    if (!selectedEvent.registrationOpen || selectedEvent.spotsRemaining <= 0) {
      setError({ message: `Registration for ${selectedEvent.title} is currently unavailable.` });
      return;
    }

    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setError({ message: 'Please enter a valid 10–15 digit mobile number.' });
      return;
    }

    const totalParticipants = 1 + teamMembers.length;
    if (selectedEvent.isTeamEvent && totalParticipants > 1 && teamName.trim().length < 2) {
      setError({ message: 'Please provide a Team Name (at least 2 characters).' });
      return;
    }

    for (let i = 0; i < teamMembers.length; i++) {
      const m = teamMembers[i];
      if (!m.name.trim() || !m.email.trim() || !m.department.trim()) {
        setError({
          message: `Please complete all fields for Team Member ${i + 2}.`,
        });
        return;
      }
    }

    setSubmitting(true);
    try {
      const response = await submitRegistration({
        fullName: fullName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        college: college.trim(),
        department: department.trim(),
        academicYear,
        eventId: selectedEvent.id,
        teamName: selectedEvent.isTeamEvent && teamName.trim() ? teamName.trim() : null,
        teamMembers,
      });
      setConfirmation(response);
      onRegistrationCreated();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError) {
        setError({
          message: err.message,
          existingCode: err.existingRegistrationCode,
        });
      } else {
        setError({ message: 'Unable to submit registration. Please try again.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
        <PassConfirmationCard result={confirmation} config={config} />

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => {
              setConfirmation(null);
              setError(null);
            }}
            className="px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] bg-white rounded-lg transition-colors cursor-pointer"
          >
            Register for Another Event
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#142D4E] rounded-lg transition-colors cursor-pointer"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-[#B45309] tracking-wide">
          {config.collegeName} · SympoFest 2026
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
          Participant &amp; Team Registration
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed text-justify hyphens-auto">
          Complete the form below to receive a unique <span className="font-mono text-[#0B1F3A]">SYMP-2026</span> pass ID and downloadable QR-coded PDF confirmation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-4 flex items-start gap-3 text-sm"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-medium">{error.message}</p>
                {error.existingCode && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ page: 'lookup', code: error.existingCode })
                    }
                    className="text-xs font-semibold text-[#0B1F3A] underline underline-offset-4 cursor-pointer"
                  >
                    Open Pass Lookup for {error.existingCode}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Event Selection */}
          <div className="space-y-2">
            <label
              htmlFor="reg-event"
              className="block text-sm font-semibold text-[#0B1F3A]"
            >
              Selected Event *
            </label>
            <select
              id="reg-event"
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(Number(e.target.value))}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
            >
              {events.map((ev) => {
                const disabled = !ev.registrationOpen || ev.spotsRemaining <= 0;
                const statusSuffix = !ev.registrationOpen
                  ? '(Closed)'
                  : ev.spotsRemaining <= 0
                    ? '(Full)'
                    : `(${ev.spotsRemaining} spots left)`;
                return (
                  <option key={ev.id} value={ev.id} disabled={disabled}>
                    {ev.title} — {ev.category} {statusSuffix}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Lead Participant Info */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              {selectedEvent?.isTeamEvent ? 'Team Lead / Primary Participant' : 'Participant Details'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Karthik Sundaram"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                  Email Address *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-mobile" className="block text-xs font-semibold text-slate-700">
                  Mobile Number *
                </label>
                <input
                  id="reg-mobile"
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-college" className="block text-xs font-semibold text-slate-700">
                  College / Institution *
                </label>
                <input
                  id="reg-college"
                  type="text"
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="Silverton Institute of Technology"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-dept" className="block text-xs font-semibold text-slate-700">
                  Department *
                </label>
                <input
                  id="reg-dept"
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Computer Science & Engineering"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-year" className="block text-xs font-semibold text-slate-700">
                  Academic Year *
                </label>
                <select
                  id="reg-year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value as AcademicYear)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                >
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Dynamic Team Section */}
          {selectedEvent?.isTeamEvent && (
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                    Team Details
                  </h2>
                  <p className="text-xs text-slate-500 text-justify hyphens-auto">
                    {selectedEvent.title} allows {selectedEvent.minTeamSize} to {selectedEvent.maxTeamSize} total members (including you as Team Lead).
                  </p>
                </div>

                {teamMembers.length < maxExtraMembers && (
                  <button
                    type="button"
                    onClick={handleAddMember}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B1F3A] bg-[#F5F7FA] hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Team Member</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-team-name" className="block text-xs font-semibold text-slate-700">
                  Team Name {1 + teamMembers.length > 1 ? '*' : '(Optional for solo)'}
                </label>
                <input
                  id="reg-team-name"
                  type="text"
                  required={1 + teamMembers.length > 1}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Circuit Breakers"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623] focus:border-[#0B1F3A]"
                />
              </div>

              {teamMembers.map((member, index) => (
                <div
                  key={index}
                  className="bg-[#F5F7FA] border border-slate-200 rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0B1F3A]">
                      Team Member {index + 2}
                    </span>
                    {teamMembers.length > minExtraMembers && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(index)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      aria-label={`Team Member ${index + 2} Name`}
                      value={member.name}
                      onChange={(e) => updateMemberField(index, 'name', e.target.value)}
                      placeholder="Full Name *"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                    <input
                      type="email"
                      required
                      aria-label={`Team Member ${index + 2} Email`}
                      value={member.email}
                      onChange={(e) => updateMemberField(index, 'email', e.target.value)}
                      placeholder="Email Address *"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                    <input
                      type="text"
                      required
                      aria-label={`Team Member ${index + 2} Department`}
                      value={member.department}
                      onChange={(e) => updateMemberField(index, 'department', e.target.value)}
                      placeholder="Department *"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                    <select
                      aria-label={`Team Member ${index + 2} Academic Year`}
                      value={member.year}
                      onChange={(e) =>
                        updateMemberField(index, 'year', e.target.value as AcademicYear)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    >
                      {ACADEMIC_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              One registration per email per event. Duplicate entries are automatically blocked.
            </p>
            <button
              type="submit"
              disabled={submitting || !selectedEvent?.registrationOpen || (selectedEvent?.spotsRemaining ?? 0) <= 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Generating Pass...' : 'Complete Registration'}</span>
            </button>
          </div>
        </form>

        {/* Right Summary Panel */}
        <aside className="lg:col-span-4 space-y-5">
          {selectedEvent && (
            <div className="bg-[#0B1F3A] text-white rounded-xl p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#FFC857]">Selected Event Summary</p>
                <h2 className="font-display text-xl font-bold text-white">
                  {selectedEvent.title}
                </h2>
              </div>

              <div className="space-y-2 text-sm text-slate-200 border-t border-white/10 pt-4">
                <p>Track: {selectedEvent.category}</p>
                <p>Date: {selectedEvent.eventDateLabel}</p>
                <p>Time: {selectedEvent.timeSlot}</p>
                <p>Venue: {selectedEvent.venue}</p>
                <p className="tabular-nums">
                  Availability: {selectedEvent.spotsRemaining} of {selectedEvent.maxCapacity} spots left
                </p>
              </div>

              <div className="bg-[#142D4E] rounded-lg p-4 text-xs text-slate-200 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[#FFC857]">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  <span>Team Size Rule</span>
                </div>
                <p>
                  {selectedEvent.isTeamEvent
                    ? `Team of ${selectedEvent.minTeamSize} to ${selectedEvent.maxTeamSize} participants.`
                    : 'Individual participation only.'}
                </p>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
              Already Registered?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed text-justify hyphens-auto">
              Use your <span className="font-mono text-[#0B1F3A]">SYMP-2026</span> ID and email on the Pass Lookup page to view your QR pass or re-download your PDF confirmation.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'lookup' })}
              className="w-full py-2.5 px-4 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] rounded-lg transition-colors cursor-pointer"
            >
              Go to Pass Lookup
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
