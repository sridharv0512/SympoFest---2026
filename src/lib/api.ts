import type {
  AcademicYear,
  AdminAuthStatus,
  AdminStats,
  AdminUser,
  RegistrationRecord,
  RegistrationResponse,
  SymposiumConfig,
  SymposiumEvent,
  TeamMember,
} from '../types/symposium.ts';

export class ApiError extends Error {
  status: number;
  code?: string;
  existingRegistrationCode?: string;

  constructor(
    status: number,
    message: string,
    extra?: { code?: string; existingRegistrationCode?: string },
  ) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.existingRegistrationCode = extra?.existingRegistrationCode;
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error || 'Request failed.', {
      code: data.code,
      existingRegistrationCode: data.existingRegistrationCode,
    });
  }
  return data as T;
}

export function fetchConfig(): Promise<SymposiumConfig> {
  return requestJson<SymposiumConfig>('/api/config');
}

export function fetchEvents(): Promise<{ events: SymposiumEvent[] }> {
  return requestJson<{ events: SymposiumEvent[] }>('/api/events');
}

export interface SubmitRegistrationPayload {
  fullName: string;
  email: string;
  mobile: string;
  college: string;
  department: string;
  academicYear: AcademicYear;
  eventId: number;
  teamName: string | null;
  teamMembers: TeamMember[];
}

export function submitRegistration(
  payload: SubmitRegistrationPayload,
): Promise<RegistrationResponse> {
  return requestJson<RegistrationResponse>('/api/registrations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function lookupRegistration(
  registrationCode: string,
  email: string,
): Promise<RegistrationResponse> {
  return requestJson<RegistrationResponse>('/api/registrations/lookup', {
    method: 'POST',
    body: JSON.stringify({ registrationCode, email }),
  });
}

export async function downloadPassPdf(
  registrationCode: string,
  auth: { downloadToken?: string; adminToken?: string },
): Promise<void> {
  const query = auth.downloadToken
    ? `?token=${encodeURIComponent(auth.downloadToken)}`
    : '';
  const headers: Record<string, string> = {};
  if (auth.adminToken) {
    headers.Authorization = `Bearer ${auth.adminToken}`;
  }

  const res = await fetch(
    `/api/registrations/${encodeURIComponent(registrationCode)}/pdf${query}`,
    { headers },
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errData.error || 'Unable to download PDF pass.');
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `SympoFest-Pass-${registrationCode.toUpperCase()}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

// Admin APIs
export function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  return requestJson<AdminAuthStatus>('/api/admin/auth/status');
}

export function setupAdminAccount(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: AdminUser }> {
  return requestJson<{ token: string; user: AdminUser }>('/api/admin/auth/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AdminUser }> {
  return requestJson<{ token: string; user: AdminUser }>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function changeAdminPassword(
  token: string,
  payload: { currentPassword: string; newPassword: string },
): Promise<{ updated: boolean }> {
  return requestJson<{ updated: boolean }>('/api/admin/auth/change-password', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export function fetchAdminStats(token: string): Promise<AdminStats> {
  return requestJson<AdminStats>('/api/admin/stats', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchAdminRegistrations(
  token: string,
  filters: { search?: string; eventId?: number; status?: string },
): Promise<{ registrations: RegistrationRecord[] }> {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.eventId) params.set('eventId', String(filters.eventId));
  if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);

  const qs = params.toString();
  return requestJson<{ registrations: RegistrationRecord[] }>(
    `/api/admin/registrations${qs ? `?${qs}` : ''}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

export function updateAdminRegistrationStatus(
  token: string,
  code: string,
  status: RegistrationRecord['status'],
): Promise<{ registration: RegistrationRecord }> {
  return requestJson<{ registration: RegistrationRecord }>(
    `/api/admin/registrations/${encodeURIComponent(code)}/status`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    },
  );
}

export function deleteAdminRegistration(
  token: string,
  code: string,
): Promise<{ deleted: boolean; registrationCode: string }> {
  return requestJson<{ deleted: boolean; registrationCode: string }>(
    `/api/admin/registrations/${encodeURIComponent(code)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

export function resetAdminRegistrations(
  token: string,
): Promise<{ reset: boolean; deletedCount: number }> {
  return requestJson<{ reset: boolean; deletedCount: number }>(
    '/api/admin/registrations/reset',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

export interface AdminEventInput {
  title: string;
  category: string;
  tagline: string;
  shortDescription: string;
  fullDescription: string;
  guidelines: string[];
  judgingCriteria: string[];
  isTeamEvent: boolean;
  minTeamSize: number;
  maxTeamSize: number;
  maxCapacity: number;
  eventDateLabel: string;
  timeSlot: string;
  venue: string;
  prizePool: string;
  registrationOpen: boolean;
  imageUrl?: string;
  featured?: boolean;
}

export function createAdminEvent(
  token: string,
  payload: AdminEventInput,
): Promise<{ event: SymposiumEvent }> {
  return requestJson<{ event: SymposiumEvent }>('/api/admin/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export function updateAdminEvent(
  token: string,
  eventId: number,
  payload: Partial<AdminEventInput>,
): Promise<{ event: SymposiumEvent }> {
  return requestJson<{ event: SymposiumEvent }>(`/api/admin/events/${eventId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export function deleteAdminEvent(
  token: string,
  eventId: number,
): Promise<{ deleted: boolean; eventId: number; deletedRegistrationsCount: number }> {
  return requestJson<{ deleted: boolean; eventId: number; deletedRegistrationsCount: number }>(
    `/api/admin/events/${eventId}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

export function updateAdminConfig(
  token: string,
  payload: {
    targetDateIso?: string;
    eventDatesLabel?: string;
    announcementText?: string;
    symposiumVenue?: string;
  },
): Promise<{ config: SymposiumConfig }> {
  return requestJson<{ config: SymposiumConfig }>('/api/admin/config', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}
