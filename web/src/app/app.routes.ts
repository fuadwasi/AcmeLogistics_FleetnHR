import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { STAFF_ROLES } from './core/models';
import { AuditPage } from './pages/audit';
import { DashboardPage } from './pages/dashboard';
import { DispatchPage } from './pages/dispatch';
import { DocumentsPage } from './pages/documents';
import { DriversPage } from './pages/drivers';
import { DryRunPage } from './pages/dry-run';
import { ForbiddenPage } from './pages/forbidden';
import { LettersPage } from './pages/letters';
import { NoAccessPage } from './pages/no-access';
import { RulesPage } from './pages/rules';
import { SignInPage } from './pages/sign-in';
import { TemplatesPage } from './pages/templates';
import { TenantsPage } from './pages/tenants';
import { TripsPage } from './pages/trips';
import { UsersPage } from './pages/users';
import { VehiclesPage } from './pages/vehicles';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'sign-in', component: SignInPage },
  { path: 'forbidden', component: ForbiddenPage },
  { path: 'no-access', component: NoAccessPage, canActivate: [authGuard] },
  {
    path: 'dashboard',
    component: DashboardPage,
    canActivate: [authGuard, roleGuard(STAFF_ROLES)],
  },
  {
    path: 'users',
    component: UsersPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'company_admin'])],
  },
  {
    path: 'tenants',
    component: TenantsPage,
    canActivate: [authGuard, roleGuard(['platform_admin'])],
  },
  {
    path: 'vehicles',
    component: VehiclesPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'fleet_manager'])],
  },
  {
    path: 'drivers',
    component: DriversPage,
    canActivate: [authGuard, roleGuard(STAFF_ROLES)],
  },
  {
    path: 'documents',
    component: DocumentsPage,
    canActivate: [authGuard, roleGuard(STAFF_ROLES)],
  },
  {
    path: 'trips',
    component: TripsPage,
    canActivate: [authGuard, roleGuard(STAFF_ROLES)],
  },
  {
    path: 'dispatch',
    component: DispatchPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'fleet_manager'])],
  },
  {
    path: 'rules',
    component: RulesPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'hr_officer'])],
  },
  {
    path: 'templates',
    component: TemplatesPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'hr_officer'])],
  },
  {
    path: 'dry-run',
    component: DryRunPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'hr_officer'])],
  },
  {
    path: 'letters',
    component: LettersPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'hr_officer'])],
  },
  {
    path: 'audit',
    component: AuditPage,
    canActivate: [authGuard, roleGuard(['platform_admin', 'company_admin'])],
  },
  { path: '**', redirectTo: 'dashboard' },
];
