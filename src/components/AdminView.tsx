import {
  AlertCircle,
  BarChart3,
  CalendarCog,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  changeAdminPassword,
  createAdminEvent,
  deleteAdminEvent,
  deleteAdminRegistration,
  downloadPassPdf,
  fetchAdminAuthStatus,
  fetchAdminRegistrations,
  fetchAdminStats,
  loginAdmin,
  resetAdminRegistrations,
  setupAdminAccount,
  updateAdminConfig,
  updateAdminEvent,
  updateAdminRegistrationStatus,
  type AdminEventInput,
} from '../lib/api.ts';
import type {
  AdminAuthStatus,
  AdminStats,
  AdminUser,
  RegistrationRecord,
  SymposiumConfig,
  SymposiumEvent,
} from '../types/symposium.ts';

interface AdminViewProps {
  events: SymposiumEvent[];
  config: SymposiumConfig;
  onDataUpdated: () => void;
}

type AdminTab = 'overview' | 'registrations' | 'events' | 'settings';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminView({ events, config, onDataUpdated }: AdminViewProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  // Auth form state
  const [setupName, setSetupName] = useState('Symposium Coordinator');
  const [authEmail, setAuthEmail] = useState('admin@silverton.edu.in');
  const [authPassword, setAuthPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Workspace state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Registration search/filters
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [inspectReg, setInspectReg] = useState<RegistrationRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RegistrationRecord | null>(null);
  const [deletingReg, setDeletingReg] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resettingAll, setResettingAll] = useState(false);

  // Event modal state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<SymposiumEvent | null>(null);
  const [deleteEventTarget, setDeleteEventTarget] = useState<SymposiumEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const [eventForm, setEventForm] = useState<{
    title: string;
    category: string;
    tagline: string;
    shortDescription: string;
    fullDescription: string;
    guidelinesText: string;
    judgingText: string;
    isTeamEvent: boolean;
    minTeamSize: number;
    maxTeamSize: number;
    maxCapacity: number;
    eventDateLabel: string;
    timeSlot: string;
    venue: string;
    prizePool: string;
    registrationOpen: boolean;
    featured: boolean;
  }>({
    title: '',
    category: 'Technical',
    tagline: '',
    shortDescription: '',
    fullDescription: '',
    guidelinesText: '',
    judgingText: '',
    isTeamEvent: false,
    minTeamSize: 1,
    maxTeamSize: 1,
    maxCapacity: 60,
    eventDateLabel: 'Dec 18, 2026 (Configurable)',
    timeSlot: '10:00 AM – 04:00 PM',
    venue: 'Main Block, Silverton Campus',
    prizePool: '₹15,000 + Certificates',
    registrationOpen: true,
    featured: false,
  });
  const [savingEvent, setSavingEvent] = useState(false);

  // Settings state
  const [settingsForm, setSettingsForm] = useState({
    targetDateIso: config.targetDateIso,
    eventDatesLabel: config.eventDatesLabel,
    symposiumVenue: config.symposiumVenue,
    announcementText: config.announcementText,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    setSettingsForm({
      targetDateIso: config.targetDateIso,
      eventDatesLabel: config.eventDatesLabel,
      symposiumVenue: config.symposiumVenue,
      announcementText: config.announcementText,
    });
  }, [config]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    let active = true;
    setAuthLoading(true);
    fetchAdminAuthStatus()
      .then((status) => {
        if (!active) return;
        setAuthStatus(status);
        if (status.adminEmailHint) {
          setAuthEmail(status.adminEmailHint);
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthError('Unable to check administrator status.');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!adminToken) return;
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const [statsData, regData] = await Promise.all([
        fetchAdminStats(adminToken),
        fetchAdminRegistrations(adminToken, {
          search: searchQuery.trim() || undefined,
          eventId: eventFilter !== 'ALL' ? Number(eventFilter) : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
        }),
      ]);
      setStats(statsData);
      setRegistrations(regData.registrations);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAdminToken(null);
        setAdminUser(null);
        setAuthError('Your administrator session expired. Please sign in again.');
      } else {
        setWorkspaceError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      }
    } finally {
      setWorkspaceLoading(false);
    }
  }, [adminToken, searchQuery, eventFilter, statusFilter]);

  useEffect(() => {
    if (adminToken) {
      loadWorkspaceData();
    }
  }, [adminToken, loadWorkspaceData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authStatus?.needsSetup) {
      if (authPassword.length < 8) {
        setAuthError('Administrator password must be at least 8 characters.');
        return;
      }
      if (authPassword !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const res = authStatus?.needsSetup
        ? await setupAdminAccount({
            name: setupName.trim(),
            email: authEmail.trim(),
            password: authPassword,
          })
        : await loginAdmin({
            email: authEmail.trim(),
            password: authPassword,
          });
      setAdminToken(res.token);
      setAdminUser(res.user);
      setAuthPassword('');
      setConfirmPassword('');
      if (authStatus?.needsSetup) {
        setAuthStatus((prev) => (prev ? { ...prev, needsSetup: false } : prev));
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = () => {
    setAdminToken(null);
    setAdminUser(null);
    setStats(null);
    setRegistrations([]);
  };

  const handleStatusChange = async (
    code: string,
    nextStatus: RegistrationRecord['status'],
  ) => {
    if (!adminToken) return;
    try {
      await updateAdminRegistrationStatus(adminToken, code, nextStatus);
      await loadWorkspaceData();
      onDataUpdated();
      showToast(`Updated ${code} to ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDownloadPdf = async (code: string) => {
    if (!adminToken) return;
    try {
      await downloadPassPdf(code, { adminToken });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to download PDF pass.');
    }
  };

  const handleConfirmDeleteRegistration = async () => {
    if (!adminToken || !deleteTarget) return;
    setDeletingReg(true);
    setWorkspaceError(null);
    try {
      await deleteAdminRegistration(adminToken, deleteTarget.registrationCode);
      const removedCode = deleteTarget.registrationCode;
      setDeleteTarget(null);
      await loadWorkspaceData();
      onDataUpdated();
      showToast(`Deleted registration ${removedCode}`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to delete registration.');
    } finally {
      setDeletingReg(false);
    }
  };

  const handleConfirmResetAll = async () => {
    if (!adminToken) return;
    setResettingAll(true);
    setWorkspaceError(null);
    try {
      const res = await resetAdminRegistrations(adminToken);
      setResetConfirmOpen(false);
      await loadWorkspaceData();
      onDataUpdated();
      showToast(`Cleared ${res.deletedCount} registration(s) · Reset ID to SYMP-2026-0001`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to reset registrations.');
    } finally {
      setResettingAll(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Registration ID',
      'Status',
      'Event',
      'Participant Name',
      'Email',
      'Mobile',
      'College',
      'Department',
      'Academic Year',
      'Team Name',
      'Team Members Count',
      'Registered At',
    ];
    const rows = registrations.map((r) => [
      r.registrationCode,
      r.status,
      r.eventTitle,
      r.fullName,
      r.email,
      r.mobile,
      r.college,
      r.department,
      r.academicYear,
      r.teamName || '',
      String(1 + r.teamMembers.length),
      r.createdAt,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sympofest-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const openCreateEventModal = () => {
    setEditingEvent(null);
    setEventForm({
      title: '',
      category: 'Technical',
      tagline: '',
      shortDescription: '',
      fullDescription: '',
      guidelinesText:
        'Bring a valid college photo ID and SympoFest QR pass.\nAdhere to time limits and jury instructions.',
      judgingText: 'Technical Execution (50%)\nClarity & Impact (50%)',
      isTeamEvent: true,
      minTeamSize: 2,
      maxTeamSize: 3,
      maxCapacity: 50,
      eventDateLabel: 'Dec 18, 2026 (Configurable)',
      timeSlot: '10:00 AM – 04:00 PM',
      venue: 'Silverton Innovation Block',
      prizePool: '₹20,000 + Certificates',
      registrationOpen: true,
      featured: false,
    });
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev: SymposiumEvent) => {
    setEditingEvent(ev);
    setEventForm({
      title: ev.title,
      category: ev.category,
      tagline: ev.tagline,
      shortDescription: ev.shortDescription,
      fullDescription: ev.fullDescription,
      guidelinesText: ev.guidelines.join('\n'),
      judgingText: ev.judgingCriteria.join('\n'),
      isTeamEvent: ev.isTeamEvent,
      minTeamSize: ev.minTeamSize,
      maxTeamSize: ev.maxTeamSize,
      maxCapacity: ev.maxCapacity,
      eventDateLabel: ev.eventDateLabel,
      timeSlot: ev.timeSlot,
      venue: ev.venue,
      prizePool: ev.prizePool,
      registrationOpen: ev.registrationOpen,
      featured: ev.featured,
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingEvent(true);
    setWorkspaceError(null);

    const guidelines = eventForm.guidelinesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const judgingCriteria = eventForm.judgingText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: AdminEventInput = {
      title: eventForm.title.trim(),
      category: eventForm.category.trim(),
      tagline: eventForm.tagline.trim(),
      shortDescription: eventForm.shortDescription.trim(),
      fullDescription: eventForm.fullDescription.trim(),
      guidelines: guidelines.length > 0 ? guidelines : ['Standard symposium guidelines apply.'],
      judgingCriteria: judgingCriteria.length > 0 ? judgingCriteria : ['Jury evaluation (100%)'],
      isTeamEvent: eventForm.isTeamEvent,
      minTeamSize: eventForm.isTeamEvent ? Number(eventForm.minTeamSize) : 1,
      maxTeamSize: eventForm.isTeamEvent ? Number(eventForm.maxTeamSize) : 1,
      maxCapacity: Number(eventForm.maxCapacity),
      eventDateLabel: eventForm.eventDateLabel.trim(),
      timeSlot: eventForm.timeSlot.trim(),
      venue: eventForm.venue.trim(),
      prizePool: eventForm.prizePool.trim(),
      registrationOpen: eventForm.registrationOpen,
      featured: eventForm.featured,
    };

    try {
      if (editingEvent) {
        await updateAdminEvent(adminToken, editingEvent.id, payload);
        showToast(`Updated "${payload.title}"`);
      } else {
        await createAdminEvent(adminToken, payload);
        showToast(`Created "${payload.title}"`);
      }
      setEventModalOpen(false);
      onDataUpdated();
      await loadWorkspaceData();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleToggleEventOpen = async (ev: SymposiumEvent) => {
    if (!adminToken) return;
    try {
      await updateAdminEvent(adminToken, ev.id, {
        registrationOpen: !ev.registrationOpen,
      });
      onDataUpdated();
      await loadWorkspaceData();
      showToast(
        `${ev.title} registration ${!ev.registrationOpen ? 'opened' : 'closed'}`,
      );
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to toggle event status.');
    }
  };

  const handleConfirmDeleteEvent = async () => {
    if (!adminToken || !deleteEventTarget) return;
    setDeletingEvent(true);
    setWorkspaceError(null);
    try {
      const removedTitle = deleteEventTarget.title;
      const res = await deleteAdminEvent(adminToken, deleteEventTarget.id);
      setDeleteEventTarget(null);
      onDataUpdated();
      await loadWorkspaceData();
      showToast(
        res.deletedRegistrationsCount > 0
          ? `Deleted "${removedTitle}" and ${res.deletedRegistrationsCount} registration(s)`
          : `Deleted "${removedTitle}"`,
      );
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to delete event.');
    } finally {
      setDeletingEvent(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    setWorkspaceError(null);
    try {
      await updateAdminConfig(adminToken, settingsForm);
      onDataUpdated();
      showToast('Symposium settings saved');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from your current password.');
      return;
    }

    setChangingPassword(true);
    try {
      await changeAdminPassword(adminToken, {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('Administrator password updated');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to update administrator password.',
      );
    } finally {
      setChangingPassword(false);
    }
  };

  // Unauthenticated View (First-run Setup or Login)
  if (!adminToken) {
    return (
      <div className="max-w-lg mx-auto w-full px-4 py-14 sm:py-20">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-[#0B1F3A] text-white p-6 sm:p-8 border-b-4 border-[#F5A623] space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFC857]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{config.collegeName}</span>
            </div>
            <h1 className="font-display text-2xl font-bold">
              {authStatus?.needsSetup
                ? 'Initialize Administrator Account'
                : 'SympoFest Admin Portal'}
            </h1>
            <p className="text-sm text-slate-300">
              {authStatus?.needsSetup
                ? 'Create the primary symposium coordinator credentials to unlock event management and registration tracking.'
                : 'Sign in to manage events, monitor registrations, verify IDs, and download participant passes.'}
            </p>
          </div>

          {authLoading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Checking portal status...</span>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="p-6 sm:p-8 space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3.5 flex items-start gap-2.5 text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              {authStatus?.needsSetup && (
                <div className="space-y-1.5">
                  <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700">
                    Administrator Name *
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                  Administrator Email *
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="admin@silverton.edu.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
                  {authStatus?.needsSetup ? 'Create Password (min 8 characters) *' : 'Password *'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={authStatus?.needsSetup ? 8 : 1}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                />
              </div>

              {authStatus?.needsSetup && (
                <div className="space-y-1.5">
                  <label htmlFor="admin-confirm" className="block text-xs font-semibold text-slate-700">
                    Confirm Password *
                  </label>
                  <input
                    id="admin-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {authSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {authSubmitting
                    ? 'Authenticating...'
                    : authStatus?.needsSetup
                      ? 'Create Admin Account & Sign In'
                      : 'Sign In to Dashboard'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Authenticated SaaS Admin Workspace
  const sidebarItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Overview & Stats', icon: BarChart3 },
    { id: 'registrations', label: 'Registrations', icon: Users },
    { id: 'events', label: 'Events Manager', icon: CalendarCog },
    { id: 'settings', label: 'Symposium Settings', icon: Settings },
  ];

  const activeTabTitle =
    sidebarItems.find((item) => item.id === activeTab)?.label || 'Overview';

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col lg:flex-row min-h-[640px]">
        {/* Sidebar */}
        <aside className="lg:w-64 bg-[#0B1F3A] text-white shrink-0 flex flex-col justify-between">
          <div className="p-5 space-y-6">
            <div className="space-y-1 pb-4 border-b border-white/10">
              <p className="text-xs font-semibold text-[#FFC857]">Administrator Console</p>
              <p className="font-display text-base font-bold text-white truncate">
                {adminUser?.name}
              </p>
              <p className="text-xs text-slate-300 truncate">{adminUser?.email}</p>
            </div>

            <nav aria-label="Admin Navigation" className="space-y-1">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#142D4E] text-[#FFC857] border border-white/10'
                        : 'text-slate-200 hover:bg-[#142D4E]/60 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-5 border-t border-white/10">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-[#142D4E] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Breadcrumb Header */}
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-[#F5F7FA]/60">
            <div className="text-sm text-slate-600 flex items-center gap-2">
              <span className="font-medium text-slate-500">Admin</span>
              <span aria-hidden="true">/</span>
              <span className="font-display font-bold text-[#0B1F3A]">{activeTabTitle}</span>
            </div>

            <div className="flex items-center gap-3">
              {toastMessage && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{toastMessage}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => loadWorkspaceData()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:border-[#0B1F3A] rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${workspaceLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {workspaceError && (
            <div
              role="alert"
              className="mx-6 mt-5 bg-red-50 border border-red-200 text-red-900 rounded-lg p-3.5 flex items-center justify-between gap-3 text-sm"
            >
              <span>{workspaceError}</span>
              <button
                type="button"
                onClick={() => setWorkspaceError(null)}
                className="text-xs font-semibold underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="p-6 space-y-8 flex-1 overflow-x-auto">
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Total Registrations</p>
                    <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                      {stats?.totalRegistrations ?? 0}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Checked In</p>
                    <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                      {stats?.checkedInCount ?? 0}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Unique Participants</p>
                    <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                      {stats?.uniqueParticipants ?? 0}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-4 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Open Events</p>
                    <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                      {stats?.openEvents ?? 0} / {stats?.totalEvents ?? events.length}
                    </p>
                  </div>
                </div>

                {/* Per-event Capacity Breakdown */}
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                    Event Capacity &amp; Registration Fill
                  </h2>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#142D4E] text-white text-xs">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Event</th>
                          <th className="py-2.5 px-4 font-semibold">Category</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Registered</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Capacity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(stats?.perEvent || []).map((row) => (
                          <tr key={row.eventId} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-medium text-[#0B1F3A]">
                              {row.title}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">{row.category}</td>
                            <td className="py-2.5 px-4 text-xs font-semibold">
                              <span
                                className={
                                  row.registrationOpen ? 'text-emerald-700' : 'text-slate-500'
                                }
                              >
                                {row.registrationOpen ? 'Open' : 'Closed'}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0B1F3A]">
                              {row.registeredCount}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                              {row.maxCapacity}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Registrations */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                      Recent Registrations
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('registrations')}
                      className="text-xs font-semibold text-[#0B1F3A] hover:text-[#B45309] underline underline-offset-4 cursor-pointer"
                    >
                      View All Registrations
                    </button>
                  </div>

                  {!stats || stats.recentRegistrations.length === 0 ? (
                    <div className="border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
                      No participant registrations recorded yet. New submissions will appear here immediately with sequential <span className="font-mono">SYMP-2026</span> IDs.
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 text-slate-600 text-xs">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Registration ID</th>
                            <th className="py-2.5 px-4 font-semibold">Participant</th>
                            <th className="py-2.5 px-4 font-semibold">Event</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                            <th className="py-2.5 px-4 font-semibold text-right">PDF Pass</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {stats.recentRegistrations.map((reg) => (
                            <tr key={reg.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-4 font-mono font-semibold text-[#0B1F3A] tabular-nums">
                                {reg.registrationCode}
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="font-medium text-[#0B1F3A]">{reg.fullName}</div>
                                <div className="text-xs text-slate-500">{reg.college}</div>
                              </td>
                              <td className="py-2.5 px-4 text-slate-700">{reg.eventTitle}</td>
                              <td className="py-2.5 px-4 text-xs font-semibold text-slate-700">
                                {reg.status.replace('_', ' ')}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadPdf(reg.registrationCode)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:text-[#B45309] cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>PDF</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: REGISTRATIONS & PARTICIPANTS */}
            {activeTab === 'registrations' && (
              <div className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search SYMP-2026 ID, name, email, college..."
                        aria-label="Search registrations"
                        className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                      />
                    </div>

                    <select
                      aria-label="Filter by event"
                      value={eventFilter}
                      onChange={(e) => setEventFilter(e.target.value)}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    >
                      <option value="ALL">All Events</option>
                      {events.map((ev) => (
                        <option key={ev.id} value={String(ev.id)}>
                          {ev.title}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="CHECKED_IN">Checked In</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={registrations.length === 0}
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      disabled={resettingAll}
                      onClick={() => setResetConfirmOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset All</span>
                    </button>
                  </div>
                </div>

                {registrations.length === 0 ? (
                  <div className="border border-slate-200 rounded-xl p-10 text-center space-y-2">
                    <p className="font-display text-base font-semibold text-[#0B1F3A]">
                      No matching registrations found
                    </p>
                    <p className="text-sm text-slate-600">
                      Try clearing your search query or filters, or wait for participants to register.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#142D4E] text-white text-xs">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">ID</th>
                          <th className="py-2.5 px-4 font-semibold">Participant</th>
                          <th className="py-2.5 px-4 font-semibold">Event &amp; Team</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {registrations.map((reg) => (
                          <tr key={reg.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono text-xs font-bold text-[#0B1F3A] tabular-nums whitespace-nowrap">
                              {reg.registrationCode}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#0B1F3A]">{reg.fullName}</div>
                              <div className="text-xs text-slate-600 tabular-nums">
                                {reg.email} · {reg.mobile}
                              </div>
                              <div className="text-xs text-slate-500">
                                {reg.college} ({reg.department}, {reg.academicYear})
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-[#0B1F3A]">{reg.eventTitle}</div>
                              {reg.teamName && (
                                <div className="text-xs text-slate-600">
                                  Team: {reg.teamName} ({1 + reg.teamMembers.length} members)
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <select
                                aria-label={`Status for ${reg.registrationCode}`}
                                value={reg.status}
                                onChange={(e) =>
                                  handleStatusChange(
                                    reg.registrationCode,
                                    e.target.value as RegistrationRecord['status'],
                                  )
                                }
                                className="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                              >
                                <option value="CONFIRMED">Confirmed</option>
                                <option value="CHECKED_IN">Checked In</option>
                                <option value="CANCELLED">Cancelled</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              {reg.teamMembers.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setInspectReg(reg)}
                                  className="text-xs font-semibold text-slate-700 hover:text-[#0B1F3A] underline underline-offset-4 cursor-pointer mr-1"
                                >
                                  Roster
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(reg.registrationCode)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0B1F3A] bg-[#F5A623]/20 hover:bg-[#F5A623]/40 rounded-md transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>PDF</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete registration ${reg.registrationCode}`}
                                onClick={() => setDeleteTarget(reg)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: EVENTS MANAGER */}
            {activeTab === 'events' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                      SympoFest Events Catalog
                    </h2>
                    <p className="text-xs text-slate-600">
                      Create new competitions, adjust seat capacities, or toggle registration windows.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateEventModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Create Event</span>
                  </button>
                </div>

                {events.length === 0 ? (
                  <div className="border border-slate-200 rounded-xl p-10 text-center space-y-3">
                    <p className="font-display text-base font-semibold text-[#0B1F3A]">
                      No symposium events configured
                    </p>
                    <p className="text-sm text-slate-600">
                      Create an event to open participant registrations on the portal.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateEventModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Create Event</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                            <span className="font-semibold text-[#0B1F3A]">{ev.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {ev.registeredCount} / {ev.maxCapacity} registered
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                ev.registrationOpen ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {ev.registrationOpen ? 'Registration Open' : 'Closed'}
                            </span>
                          </div>
                          <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                            {ev.title}
                          </h3>
                          <p className="text-xs text-slate-600">
                            {ev.eventDateLabel} · {ev.timeSlot} · {ev.venue}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleEventOpen(ev)}
                            className="px-3 py-1.5 text-xs font-semibold border border-slate-300 hover:border-[#0B1F3A] text-[#0B1F3A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {ev.registrationOpen ? 'Close Reg' : 'Open Reg'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditEventModal(ev)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0B1F3A] hover:bg-[#142D4E] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete event ${ev.title}`}
                            onClick={() => setDeleteEventTarget(ev)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: SYMPOSIUM SETTINGS */}
            {activeTab === 'settings' && (
              <div className="max-w-2xl space-y-10">
                <form onSubmit={handleSaveSettings} className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                      Countdown &amp; Portal Announcements
                    </h2>
                    <p className="text-xs text-slate-600">
                      Update the configurable event date countdown target, venue text, and homepage announcement banner.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cfg-target" className="block text-xs font-semibold text-slate-700">
                      Countdown Target ISO Timestamp *
                    </label>
                    <input
                      id="cfg-target"
                      type="text"
                      required
                      value={settingsForm.targetDateIso}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, targetDateIso: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cfg-dates" className="block text-xs font-semibold text-slate-700">
                      Display Dates Label *
                    </label>
                    <input
                      id="cfg-dates"
                      type="text"
                      required
                      value={settingsForm.eventDatesLabel}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, eventDatesLabel: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cfg-venue" className="block text-xs font-semibold text-slate-700">
                      Campus Venue *
                    </label>
                    <input
                      id="cfg-venue"
                      type="text"
                      required
                      value={settingsForm.symposiumVenue}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, symposiumVenue: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cfg-announce" className="block text-xs font-semibold text-slate-700">
                      Homepage Announcement Banner *
                    </label>
                    <textarea
                      id="cfg-announce"
                      rows={3}
                      required
                      value={settingsForm.announcementText}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, announcementText: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
                  </button>
                </form>

                {/* Change Administrator Password */}
                <div className="pt-8 border-t border-slate-200 space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                      Administrator Password
                    </h2>
                    <p className="text-xs text-slate-600">
                      Update the password used to sign in to the SympoFest Admin Portal.
                    </p>
                  </div>

                  {authStatus?.envPasscodeConfigured ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700">
                      Your admin password is currently managed by the{' '}
                      <span className="font-mono font-semibold text-[#0B1F3A]">ADMIN_PASSCODE</span>{' '}
                      server environment variable. Update it in your hosting Environment settings to change the login passcode.
                    </div>
                  ) : (
                    <form onSubmit={handleChangePassword} className="space-y-4">
                      {passwordError && (
                        <div
                          role="alert"
                          className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3.5 flex items-start gap-2.5 text-sm"
                        >
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{passwordError}</span>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label htmlFor="pwd-current" className="block text-xs font-semibold text-slate-700">
                          Current Password *
                        </label>
                        <input
                          id="pwd-current"
                          type="password"
                          required
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label htmlFor="pwd-new" className="block text-xs font-semibold text-slate-700">
                            New Password (min 8 characters) *
                          </label>
                          <input
                            id="pwd-new"
                            type="password"
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor="pwd-confirm" className="block text-xs font-semibold text-slate-700">
                            Confirm New Password *
                          </label>
                          <input
                            id="pwd-confirm"
                            type="password"
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={changingPassword}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#142D4E] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {changingPassword ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>{changingPassword ? 'Updating...' : 'Update Password'}</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Team Roster Modal */}
      {inspectReg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Team Roster Details"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-[#FFC857]">{inspectReg.registrationCode}</p>
                <h3 className="font-display text-lg font-bold">
                  {inspectReg.teamName || 'Team Roster'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close roster"
                onClick={() => setInspectReg(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <div className="pb-3 border-b border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Team Lead</p>
                <p className="font-semibold text-[#0B1F3A]">{inspectReg.fullName}</p>
                <p className="text-xs text-slate-600">
                  {inspectReg.email} · {inspectReg.department} ({inspectReg.academicYear})
                </p>
              </div>
              {inspectReg.teamMembers.map((m, i) => (
                <div key={i} className="pb-2 border-b border-slate-100 last:border-b-0">
                  <p className="font-semibold text-[#0B1F3A]">
                    Member {i + 2}: {m.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {m.email} · {m.department} ({m.year})
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {eventModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingEvent ? 'Edit Event' : 'Create Event'}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-xl max-w-2xl w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editingEvent ? `Edit ${editingEvent.title}` : 'Create New Symposium Event'}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEventModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Title *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.title}
                    onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Category *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.category}
                    onChange={(e) => setEventForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Tagline *</label>
                <input
                  type="text"
                  required
                  value={eventForm.tagline}
                  onChange={(e) => setEventForm((p) => ({ ...p, tagline: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Short Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={eventForm.shortDescription}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, shortDescription: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Full Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={eventForm.fullDescription}
                  onChange={(e) =>
                    setEventForm((p) => ({ ...p, fullDescription: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Guidelines (one per line) *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={eventForm.guidelinesText}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, guidelinesText: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Judging Criteria (one per line) *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={eventForm.judgingText}
                    onChange={(e) => setEventForm((p) => ({ ...p, judgingText: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Max Capacity *</label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={eventForm.maxCapacity}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, maxCapacity: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Team Format</label>
                  <select
                    value={eventForm.isTeamEvent ? 'team' : 'solo'}
                    onChange={(e) =>
                      setEventForm((p) => ({
                        ...p,
                        isTeamEvent: e.target.value === 'team',
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="team">Team Event</option>
                    <option value="solo">Individual</option>
                  </select>
                </div>
                {eventForm.isTeamEvent && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Min Team</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={eventForm.minTeamSize}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, minTeamSize: Number(e.target.value) }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Max Team</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={eventForm.maxTeamSize}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, maxTeamSize: Number(e.target.value) }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Date Label *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.eventDateLabel}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, eventDateLabel: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Time Slot *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.timeSlot}
                    onChange={(e) => setEventForm((p) => ({ ...p, timeSlot: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Venue *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.venue}
                    onChange={(e) => setEventForm((p) => ({ ...p, venue: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Prize Pool *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.prizePool}
                    onChange={(e) => setEventForm((p) => ({ ...p, prizePool: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eventForm.registrationOpen}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, registrationOpen: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  <span>Registration Open</span>
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eventForm.featured}
                    onChange={(e) => setEventForm((p) => ({ ...p, featured: e.target.checked }))}
                    className="rounded border-slate-300"
                  />
                  <span>Featured Track</span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingEvent && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{editingEvent ? 'Save Changes' : 'Create Event'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Single Registration Delete Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Delete Registration"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Delete Registration</h3>
              <button
                type="button"
                aria-label="Close confirmation"
                onClick={() => setDeleteTarget(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-slate-700">
              <p>
                Are you sure you want to permanently delete registration{' '}
                <span className="font-mono font-bold text-[#0B1F3A]">
                  {deleteTarget.registrationCode}
                </span>{' '}
                for <strong>{deleteTarget.fullName}</strong> ({deleteTarget.eventTitle})?
              </p>
              <p className="text-xs text-slate-500">
                This frees up the event seat immediately and removes the pass record from the database.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={deletingReg}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingReg}
                  onClick={handleConfirmDeleteRegistration}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {deletingReg && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{deletingReg ? 'Deleting...' : 'Delete Registration'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset All Registrations Dialog */}
      {resetConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Reset All Registrations"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Reset All Registrations</h3>
              <button
                type="button"
                aria-label="Close reset confirmation"
                onClick={() => setResetConfirmOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-slate-700">
              <p>
                This will permanently delete <strong>all participant registrations</strong>, reset database row IDs back to <strong>1</strong>, and reset the unique code sequence back to{' '}
                <span className="font-mono font-bold text-[#0B1F3A]">SYMP-2026-0001</span>.
              </p>
              <p className="text-xs text-slate-500">
                Your SympoFest events, schedules, settings, and administrator account will remain untouched.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={resettingAll}
                  onClick={() => setResetConfirmOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={resettingAll}
                  onClick={handleConfirmResetAll}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {resettingAll && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{resettingAll ? 'Resetting...' : 'Clear All & Reset IDs'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Confirm Delete Event Dialog */}
      {deleteEventTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Delete Event"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Delete Event</h3>
              <button
                type="button"
                aria-label="Close delete event confirmation"
                onClick={() => setDeleteEventTarget(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-slate-700">
              <p>
                Are you sure you want to permanently delete{' '}
                <strong>{deleteEventTarget.title}</strong> ({deleteEventTarget.category})?
              </p>
              <p className="text-xs text-slate-500">
                {deleteEventTarget.registeredCount > 0
                  ? `This event currently has ${deleteEventTarget.registeredCount} active registration(s), which will also be permanently removed.`
                  : 'This removes the event from the public symposium catalog immediately.'}
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={deletingEvent}
                  onClick={() => setDeleteEventTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingEvent}
                  onClick={handleConfirmDeleteEvent}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {deletingEvent && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{deletingEvent ? 'Deleting...' : 'Delete Event'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
