import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly nav = [
    { path: '/dashboard', label: 'Dashboard' },
    { path: '/sign-in', label: 'Sign in' },
    { path: '/users', label: 'Users' },
    { path: '/vehicles', label: 'Vehicles' },
    { path: '/drivers', label: 'Drivers' },
    { path: '/documents', label: 'Documents' },
    { path: '/dispatch', label: 'Dispatch' },
    { path: '/rules', label: 'Rules' },
    { path: '/dry-run', label: 'Dry run' },
    { path: '/letters', label: 'Letters' },
  ];
}
