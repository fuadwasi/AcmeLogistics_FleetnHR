export type Role = 'platform_admin' | 'company_admin' | 'fleet_manager' | 'hr_officer' | 'driver';

export const ALL_ROLES: Role[] = [
  'platform_admin',
  'company_admin',
  'fleet_manager',
  'hr_officer',
  'driver',
];

export const STAFF_ROLES: Role[] = [
  'platform_admin',
  'company_admin',
  'fleet_manager',
  'hr_officer',
];

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAtUtc?: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  employeeId: string | null;
  isActive: boolean;
  createdAtUtc: string;
}

export interface VehicleRow {
  id: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  isActive: boolean;
}

export interface DriverRow {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  phone: string;
  email: string;
  licenceNumber: string;
  preferredLanguage: 'en' | 'bn';
  isActive: boolean;
  licenceStatus: string | null;
}

export interface DocumentRow {
  id: string;
  driverId: string | null;
  vehicleId: string | null;
  documentType: string;
  number: string;
  issueDate: string;
  expiryDate: string;
  isActive: boolean;
  status: string;
  owner: string | null;
  fileName: string | null;
  contentType: string | null;
  fileSize: number | null;
  hasFile: boolean;
}

export interface TripRow {
  id: string;
  reference: string;
  origin: string | null;
  destination: string | null;
  status: string;
  plannedStartUtc: string;
  plannedEndUtc: string;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
}

export interface AssignmentRow {
  id: string;
  tripId: string;
  driverId: string;
  vehicleId: string;
  status: string;
  checkedAtUtc: string;
  eligibilitySnapshot: string;
}

export interface RuleRow {
  id: string;
  ruleKey: string;
  version: number;
  name: string;
  eventType: string;
  documentType: string;
  direction: string;
  offsetDays: number;
  coolDownDays: number;
  templateCode: string;
  recipientRoles: string;
  status: string;
  publishedAtUtc: string | null;
  disabledAtUtc: string | null;
}

export interface TemplateRow {
  id: string;
  code: string;
  language: string;
  version: number;
  isApproved: boolean;
  approvedAtUtc: string | null;
}

export interface LetterRow {
  id: string;
  driverId: string;
  eventType: string;
  subjectReference: string;
  language: string;
  subject: string;
  status: string;
  issuedAtUtc: string;
}

export interface TenantRow {
  id: string;
  code: string;
  name: string;
  defaultLanguage: string;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  code?: string;
  errors?: Record<string, string[]>;
}

export function describeError(error: unknown): string {
  const body = (error as { error?: unknown })?.error;
  if (body && typeof body === 'object') {
    const problem = body as ProblemDetails;
    if (problem.errors) {
      const lines = Object.entries(problem.errors).map(
        ([field, messages]) => `${field}: ${messages.join(' ')}`,
      );
      if (lines.length) {
        return lines.join(' | ');
      }
    }
    if (problem.detail) {
      return problem.detail;
    }
    if (problem.title) {
      return problem.title;
    }
  }
  const status = (error as { status?: number })?.status;
  if (status === 0) {
    return 'The API is not reachable. Check the network and try again.';
  }
  if (status === 401) {
    return 'Your session has expired. Sign in again.';
  }
  if (status === 403) {
    return 'Your role does not allow this action.';
  }
  if (status === 404) {
    return 'The record was not found.';
  }
  return 'The request failed.';
}

export function asDateOnly(value: string): string {
  return value.slice(0, 10);
}

const dhakaZone = 'Asia/Dhaka';

export function dhakaDateTime(value: string | null | undefined): string {
  if (!value) {
    return '?';
  }

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: dhakaZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function dhakaInputToUtc(value: string): string {
  if (!value) {
    return '';
  }

  const withSeconds = value.length === 16 ? `${value}:00` : value;
  return new Date(`${withSeconds}+06:00`).toISOString();
}

export function dhakaForInput(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: dhakaZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(value));

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export interface EligibilityDocument {
  type: string;
  status: string;
  expiryDate: string | null;
  reason: string | null;
}

export interface TripDetail {
  id: string;
  reference: string;
  origin: string | null;
  destination: string | null;
  routeNotes: string | null;
  status: string;
  plannedStartUtc: string;
  plannedEndUtc: string;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  assignment: {
    id: string;
    status: string;
    checkedAtUtc: string;
    driverId: string;
    driverName: string | null;
    driverCode: string | null;
    vehicleId: string;
    vehicleRegistration: string | null;
    eligibility: {
      isEligible: boolean;
      checkedAtDhaka: string;
      documents: EligibilityDocument[];
    } | null;
  } | null;
}
