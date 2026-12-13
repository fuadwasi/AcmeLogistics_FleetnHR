import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Modal } from '../core/modal';
import { DriverRow, describeError } from '../core/models';

@Component({
  selector: 'app-drivers',
  imports: [FormsModule, Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet and HR</p>
        <h1>Drivers</h1>
        <p class="muted">
          Drivers are company employees. The driver code is their employee ID inside the company.
        </p>
      </div>
      @if (canCreate) {
        <button type="button" (click)="openAdd()" data-testid="new-driver">New driver</button>
      }
    </header>

    @if (error()) {
      <p class="banner error" data-testid="drivers-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (formOpen() && canCreate) {
      <app-modal [title]="editing() ? 'Edit driver' : 'New driver'" (closed)="formOpen.set(false)">
        <form (ngSubmit)="save()" data-testid="driver-form">
          <div class="form-grid">
            <div class="field">
              <label for="d-code">Employee ID (driver code)</label>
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
              <input
                id="d-licence"
                name="licenceNumber"
                [(ngModel)]="form.licenceNumber"
                required
              />
            </div>
            <div class="field">
              <label for="d-language">Language</label>
              <select id="d-language" name="preferredLanguage" [(ngModel)]="form.preferredLanguage">
                <option value="bn">Bangla</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
          <label class="check">
            <input type="checkbox" name="isActive" [(ngModel)]="form.isActive" />
            Driver is active
          </label>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-driver">
              {{ editing() ? 'Save changes' : 'Create driver' }}
            </button>
          </div>
        </form>
      </app-modal>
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
            <th>Employee ID</th>
            <th>English name</th>
            <th>Bangla name</th>
            <th>Licence</th>
            <th>Language</th>
            <th>Status</th>
            @if (canCreate) {
              <th>Actions</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.code }}</td>
              <td>{{ row.nameEn }}</td>
              <td>{{ row.nameBn }}</td>
              <td>{{ row.licenceNumber }}</td>
              <td>{{ row.preferredLanguage }}</td>
              <td>
                <span class="badge" [class.ok]="row.isActive" [class.bad]="!row.isActive">
                  {{ row.isActive ? 'Active' : 'Inactive' }}
                </span>
              </td>
              @if (canCreate) {
                <td>
                  <button type="button" class="ghost" (click)="openEdit(row)">Edit</button>
                </td>
              }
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
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<DriverRow | null>(null);

  protected query = '';
  protected form = {
    code: '',
    nameEn: '',
    nameBn: '',
    phone: '',
    email: '',
    licenceNumber: '',
    preferredLanguage: 'bn',
    isActive: true,
  };

  constructor() {
    void this.load();
  }

  protected openAdd(): void {
    this.editing.set(null);
    this.form = {
      code: '',
      nameEn: '',
      nameBn: '',
      phone: '',
      email: '',
      licenceNumber: '',
      preferredLanguage: 'bn',
      isActive: true,
    };
    this.error.set('');
    this.formOpen.set(true);
  }

  protected openEdit(row: DriverRow): void {
    this.editing.set(row);
    this.form = {
      code: row.code,
      nameEn: row.nameEn,
      nameBn: row.nameBn,
      phone: row.phone,
      email: row.email,
      licenceNumber: row.licenceNumber,
      preferredLanguage: row.preferredLanguage,
      isActive: row.isActive,
    };
    this.error.set('');
    this.formOpen.set(true);
  }

  protected async save(): Promise<void> {
    const editing = this.editing();
    await this.act(async () => {
      const body = { ...this.form, preferredLanguage: this.form.preferredLanguage };
      if (editing) {
        await this.api.put(`/api/v1/drivers/${editing.id}`, body);
        this.notice.set(`${this.form.nameEn} updated.`);
      } else {
        await this.api.post('/api/v1/drivers', body);
        this.notice.set(`${this.form.nameEn} created.`);
      }

      this.formOpen.set(false);
      await this.load();
    });
  }

  protected search(): void {
    this.page.set(1);
    void this.load();
  }

  protected go(step: number): void {
    this.page.set(Math.max(1, this.page() + step));
    void this.load();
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
