import { Routes } from '@angular/router';
import { Screen } from './screen';

const screen = (title: string, requirement: string, role: string) => ({
  title,
  requirement,
  role,
});

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'sign-in', component: Screen, data: screen('Sign in', 'FR-AUTH-06', 'All staff roles') },
  { path: 'users', component: Screen, data: screen('Users', 'FR-CON-03', 'Company administrator') },
  { path: 'vehicles', component: Screen, data: screen('Vehicles', 'FR-CON-04', 'Fleet manager') },
  {
    path: 'drivers',
    component: Screen,
    data: screen('Drivers', 'FR-CON-05', 'Fleet manager and HR'),
  },
  { path: 'documents', component: Screen, data: screen('Documents', 'FR-CON-06', 'Fleet manager') },
  { path: 'dispatch', component: Screen, data: screen('Dispatch', 'FR-CON-07', 'Fleet manager') },
  { path: 'rules', component: Screen, data: screen('Rules', 'FR-CON-08', 'HR officer') },
  { path: 'dry-run', component: Screen, data: screen('Dry run', 'FR-CON-09', 'HR officer') },
  { path: 'letters', component: Screen, data: screen('Letters', 'FR-CON-10', 'HR officer') },
  {
    path: 'dashboard',
    component: Screen,
    data: screen('Dashboard', 'FR-CON-11', 'Fleet manager and HR'),
  },
  { path: '**', redirectTo: 'dashboard' },
];
