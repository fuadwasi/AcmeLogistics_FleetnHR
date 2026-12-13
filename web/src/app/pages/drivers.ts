import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { DriverRow, describeError } from '../core/models';

@Component({
  selector: 'app-drivers',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet and HR</p>
        <h1>Drivers</h1>
        <p class="muted">
          English and Bangla names. Search matches either name, the code or the licence.
        </p>
      </div>
      @if (canCreate) {
        <button type="button" (click)="creating.set(!creating())">
          {{ creating() ? 'Cancel' : 'New driver' }}
        </button>
      }
    </header>

    @if (error()) {
      <p class="banner error" data-testid="drivers-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (creating() && canCreate) {
      <form class="card" style="margin-bottom:14px" (ngSubmit)="create()">
        <div class="form-grid">
          <div class="field">
            <label for="d-code">Code</label>
            <input id="d-code" name="code" [(ngModel)]="form.code" required />
          </div>
          <div class="field">
            <label for="d-name-en">Name (English)</label>
            <input id="d-name-en" name="nameEn" [(ngModel)]="form.nameEn" required />
          </div>
          <div class="field">
            <label for="d-name-bn">Name (Bangla)</label>
            <input id="d-name-bn" name="nameBn" [(ngModel)]="form.nameBn" required />
          </div>
          <div class="field">
            <label for="d-phone">Phone</label>
            <input id="d-phone" name="phone" [(ngModel)]="form.phone" />
          </div>
          <div class="field">
            <label for="d-email">Email</label>
            <input id="d-email" name="email" type="email" [(ngModel)]="form.email" />
          </div>
          <div class="field">
            <label for="d-licence">Licence number</label>
            <input id="d-licence" name="licenceNumber" [(ngModel)]="form.licenceNumber" required />
          </div>
          <div class="field">
            <label for="d-language">Language</label>
            <select id="d-language" name="preferredLanguage" [(ngModel)]="form.preferredLanguage">
              <option value="bn">Bangla</option>
              <option value="en">English</option>
            </select>
          </div>
          <button type="submit" [disabled]="busy()">Create driver</button>
        </div>
      </form>
    }

    <div class="toolbar">
      <div class="field">
        <label for="driver-search">Search</label>
        <input
          id="driver-search"
          name="q"
          [(ngModel)]="query"
          placeholder="Bangla or English name"
        />
      </div>
      <button type="button" class="ghost" (click)="search()">Search</button>
    </div>

    @if (loading()) {
      <p class="loading">Loading drivers...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No drivers match this view.</p>
    } @else {
      <table data-testid="drivers-table">
        <thead>
          <tr>
            <th>English name</th>
            <th>Bangla name</th>
            <th>Code</th>
            <th>Licence</th>
            <th>Language</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.nameEn }}</td>
              <td>{{ row.nameBn }}</td>
              <td>{{ row.code }}</td>
              <td>{{ row.licenceNumber }}</td>
              <td>{{ row.preferredLanguage }}</td>
              <td>
                <span class="badge" [class.ok]="row.isActive" [class.bad]="!row.isActive">
                  {{ row.isActive ? 'Active' : 'Inactive' }}
                </span>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button type="button" class="ghost" (click)="go(-1)" [disabled]="page() === 1">
          Previous
        </button>
        <span class="muted">Page {{ page() }} · {{ total() }} drivers</span>
        <button type="button" class="ghost" (click)="go(1)" [disabled]="page() * 10 >= total()">
          Next
        </button>
      </div>
    }
  `,
})
export class DriversPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  protected readonly canCreate = this.auth.can(['platform_admin', 'fleet_manager']);
  protected readonly rows = signal<DriverRow[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly creating = signal(false);

  protected query = '';
  protected form = {
    code: '',
    nameEn: '',
    nameBn: '',
    phone: '',
    email: '',
    licenceNumber: '',
    preferredLanguage: 'bn',
  };

  constructor() {
    void this.load();
  }

  protected search(): void {
    this.page.set(1);
    void this.load();
  }

  protected go(step: number): void {
    this.page.set(Math.max(1, this.page() + step));
    void this.load();
  }

  protected async create(): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await this.api.post('/api/v1/drivers', { ...this.form });
      this.notice.set(`${this.form.nameEn} created.`);
      this.creating.set(false);
      this.form = {
        code: '',
        nameEn: '',
        nameBn: '',
        phone: '',
        email: '',
        licenceNumber: '',
        preferredLanguage: 'bn',
      };
      await this.load();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<DriverRow>('/api/v1/drivers', {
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
