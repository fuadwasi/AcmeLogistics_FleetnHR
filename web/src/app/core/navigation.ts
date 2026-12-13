import { Role } from './models';

export interface NavItem {
  path: string;
  label: string;
  roles: Role[];
}

const STAFF: Role[] = ['platform_admin', 'company_admin', 'fleet_manager', 'hr_officer'];

export const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: 'Dashboard', roles: STAFF },
  { path: '/users', label: 'Users', roles: ['platform_admin', 'company_admin'] },
  { path: '/tenants', label: 'Companies', roles: ['platform_admin'] },
  { path: '/vehicles', label: 'Vehicles', roles: ['platform_admin', 'fleet_manager'] },
  { path: '/drivers', label: 'Drivers', roles: STAFF },
  { path: '/documents', label: 'Documents', roles: STAFF },
  { path: '/trips', label: 'Trips', roles: STAFF },
  { path: '/dispatch', label: 'Dispatch', roles: ['platform_admin', 'fleet_manager'] },
  { path: '/rules', label: 'Rules', roles: ['platform_admin', 'hr_officer'] },
  { path: '/templates', label: 'Templates', roles: ['platform_admin', 'hr_officer'] },
  { path: '/dry-run', label: 'Dry run', roles: ['platform_admin', 'hr_officer'] },
  { path: '/letters', label: 'Letters', roles: ['platform_admin', 'hr_officer'] },
  { path: '/audit', label: 'Audit', roles: ['platform_admin', 'company_admin'] },
];

export function navFor(role: Role | null): NavItem[] {
  return role ? NAV_ITEMS.filter((item) => item.roles.includes(role)) : [];
}

export function can(role: Role | null, roles: Role[]): boolean {
  return !!role && roles.includes(role);
}
