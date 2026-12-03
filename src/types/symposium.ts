export type AcademicYear =
  | '1st Year'
  | '2nd Year'
  | '3rd Year'
  | '4th Year'
  | 'Postgraduate';

export interface TeamMember {
  name: string;
  email: string;
  department: string;
  year: AcademicYear;
}

export interface SymposiumEvent {
  id: number;
  slug: string;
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
  registeredCount: number;
  spotsRemaining: number;
  eventDateLabel: string;
  timeSlot: string;
  venue: string;
  prizePool: string;
  registrationOpen: boolean;
  imageUrl: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SymposiumConfig {
  collegeName: string;
  symposiumName: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  targetDateIso: string;
  eventDatesLabel: string;
  announcementText: string;
  symposiumVenue: string;
}

export interface RegistrationRecord {
  id: number;
  registrationCode: string;
  eventId: number;
  eventTitle: string;
  eventCategory: string;
  eventDateLabel: string;
  eventTimeSlot: string;
  eventVenue: string;
  isTeamEvent: boolean;
  participantId: number;
  fullName: string;
  email: string;
  mobile: string;
  college: string;
  department: string;
  academicYear: AcademicYear;
  teamName: string | null;
  teamMembers: TeamMember[];
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED';
  createdAt: string;
}

export interface RegistrationResponse {
  registration: RegistrationRecord;
  qrDataUrl: string;
  downloadToken: string;
}

export interface AdminAuthStatus {
  needsSetup: boolean;
  envPasscodeConfigured: boolean;
  adminEmailHint: string | null;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface AdminStats {
  totalRegistrations: number;
  confirmedRegistrations: number;
  checkedInCount: number;
  uniqueParticipants: number;
  totalEvents: number;
  openEvents: number;
  totalCapacity: number;
  perEvent: Array<{
    eventId: number;
    title: string;
    category: string;
    registeredCount: number;
    maxCapacity: number;
    registrationOpen: boolean;
  }>;
  recentRegistrations: RegistrationRecord[];
}
