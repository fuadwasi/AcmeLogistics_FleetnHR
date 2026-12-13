import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { describeError } from '../core/models';
import { navFor } from '../core/navigation';

interface Stat {
  label: string;
  value: number;
  path: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Dashboard</p>
        <h1>Good day, {{ auth.user()?.name }}</h1>
        <p class="muted" data-testid="dashboard-role">
          Signed in as {{ roleLabel }} for {{ tenantLabel }}.
        </p>
      </div>
    </header>

    @if (error()) {
      <p class="banner error">{{ error() }}</p>
    }

    @if (loading()) {
      <p class="loading">Loading your summary...</p>
    } @else {
      <section class="stats" data-testid="dashboard-stats">
        @for (stat of stats(); track stat.label) {
          <a class="stat" [routerLink]="stat.path" style="text-decoration:none;color:inherit">
            <p class="value">{{ stat.value }}</p>
            <p class="label">{{ stat.label }}</p>
          </a>
        } @empty {
          <p class="empty">No summary is available for this role.</p>
        }
      </section>

      <section class="card">
        <h2 style="font-size:15px;margin-bottom:10px">Your areas</h2>
        <div class="inline">
          @for (item of links; track item.path) {
            <a [routerLink]="item.path">{{ item.label }}</a>
          }
        </div>
      </section>
    }
  `,
})
export class DashboardPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  protected readonly stats = signal<Stat[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly roleLabel = (this.auth.role() ?? 'unknown').replace('_', ' ');
  protected readonly tenantLabel = this.auth.user()?.email?.split('@')[1] ?? 'this company';
  protected readonly links = navFor(this.auth.role()).filter((item) => item.path !== '/dashboard');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    const role = this.auth.role();
    const requests: Promise<Stat>[] = [];

    if (
      role === 'platform_admin' ||
      role === 'company_admin' ||
      role === 'fleet_manager' ||
      role === 'hr_officer'
    ) {
      requests.push(this.count('Drivers', '/api/v1/drivers', '/drivers'));
      requests.push(this.count('Documents', '/api/v1/documents', '/documents'));
    }

    if (role === 'platform_admin' || role === 'fleet_manager') {
      requests.push(this.count('Trips', '/api/v1/trips', '/dispatch'));
      requests.push(this.count('Vehicles', '/api/v1/vehicles', '/vehicles'));
      requests.push(this.count('Assignments', '/api/v1/assignments', '/dispatch'));
    }

    if (role === 'platform_admin' || role === 'hr_officer') {
      requests.push(this.count('Rules', '/api/v1/rules', '/rules'));
      requests.push(this.count('Letters', '/api/v1/letters', '/letters'));
    }

    if (role === 'platform_admin' || role === 'company_admin') {
      requests.push(this.count('Users', '/api/v1/users', '/users'));
    }

    if (role === 'platform_admin') {
      requests.push(
        this.api
          .get<unknown[]>('/api/v1/tenants')
          .then((rows) => ({ label: 'Companies', value: rows.length, path: '/tenants' })),
      );
    }

    try {
      this.stats.set(await Promise.all(requests));
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async count(label: string, path: string, link: string): Promise<Stat> {
    const page = await this.api.page<unknown>(path, { pageSize: 1 });
    return { label, value: page.total, path: link };
  }
}
