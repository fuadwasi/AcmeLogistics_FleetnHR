import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Role, UserRow, describeError } from '../core/models';

@Component({
  selector: 'app-users',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Company administration</p>
        <h1>Users</h1>
        <p class="muted">
          Accounts in your company. Platform administrators are managed separately.
        </p>
      </div>
      <button type="button" (click)="creating.set(!creating())" data-testid="new-user">
        {{ creating() ? 'Cancel' : 'New user' }}
      </button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="users-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (creating()) {
      <form class="card" style="margin-bottom:14px" (ngSubmit)="create()">
        <div class="form-grid">
          <div class="field">
            <label for="new-name">Name</label>
            <input id="new-name" name="name" [(ngModel)]="form.name" required />
          </div>
          <div class="field">
            <label for="new-email">Email</label>
            <input id="new-email" name="email" type="email" [(ngModel)]="form.email" required />
          </div>
          <div class="field">
            <label for="new-role">Role</label>
            <select id="new-role" name="role" [(ngModel)]="form.role">
              @for (role of assignableRoles; track role) {
                <option [value]="role">{{ roleLabel(role) }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label for="new-password">Temporary password</label>
            <input
              id="new-password"
              name="password"
              type="password"
              [(ngModel)]="form.password"
              required
            />
          </div>
          <button type="submit" [disabled]="busy()" data-testid="create-user">Create user</button>
        </div>
      </form>
    }

    <div class="toolbar">
      <div class="field">
        <label for="user-search">Search</label>
        <input id="user-search" name="q" [(ngModel)]="query" placeholder="Name or email" />
      </div>
      <button type="button" class="ghost" (click)="search()">Search</button>
    </div>

    @if (loading()) {
      <p class="loading">Loading users...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No users match this view.</p>
    } @else {
      <table data-testid="users-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.name }}</td>
              <td>{{ row.email }}</td>
              <td>{{ roleLabel(row.role) }}</td>
              <td>
                <span class="badge" [class.ok]="row.isActive" [class.bad]="!row.isActive">
                  {{ row.isActive ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td>
                @if (row.id === auth.user()?.id) {
                  <span class="muted">This is you</span>
                } @else {
                  <button type="button" class="ghost" (click)="toggle(row)" [disabled]="busy()">
                    {{ row.isActive ? 'Deactivate' : 'Reactivate' }}
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button type="button" class="ghost" (click)="go(-1)" [disabled]="page() === 1">
          Previous
        </button>
        <span class="muted">Page {{ page() }} · {{ total() }} users</span>
        <button type="button" class="ghost" (click)="go(1)" [disabled]="page() * 10 >= total()">
          Next
        </button>
      </div>
    }
  `,
})
export class UsersPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  protected readonly rows = signal<UserRow[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly creating = signal(false);
  protected readonly assignableRoles: Role[] =
    this.auth.role() === 'platform_admin'
      ? ['platform_admin', 'company_admin', 'fleet_manager', 'hr_officer', 'driver']
      : ['company_admin', 'fleet_manager', 'hr_officer', 'driver'];

  protected query = '';
  protected form = { name: '', email: '', role: 'fleet_manager' as Role, password: '' };

  constructor() {
    void this.load();
  }

  protected roleLabel(role: Role | string): string {
    return String(role)
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  protected search(): void {
    this.page.set(1);
    void this.load();
  }

  protected go(step: number): void {
    this.page.set(Math.max(1, this.page() + step));
    void this.load();
  }

  protected async toggle(row: UserRow): Promise<void> {
    await this.act(async () => {
      await this.api.put(`/api/v1/users/${row.id}`, { isActive: !row.isActive });
      this.notice.set(row.isActive ? `${row.name} deactivated.` : `${row.name} reactivated.`);
    });
  }

  protected async create(): Promise<void> {
    await this.act(async () => {
      await this.api.post('/api/v1/users', {
        name: this.form.name,
        email: this.form.email,
        role: this.form.role,
        password: this.form.password,
      });
      this.notice.set(`${this.form.name} created.`);
      this.creating.set(false);
      this.form = { name: '', email: '', role: 'fleet_manager', password: '' };
      await this.load();
    });
  }

  private async act(action: () => Promise<void>): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<UserRow>('/api/v1/users', {
        q: this.query,
        page: this.page(),
        pageSize: 10,
      });
      this.rows.set(result.items);
      this.total.set(result.total);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
