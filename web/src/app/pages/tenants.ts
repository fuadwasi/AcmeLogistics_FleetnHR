import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Modal } from '../core/modal';
import { TenantRow, describeError } from '../core/models';

@Component({
  selector: 'app-tenants',
  imports: [FormsModule, Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Platform</p>
        <h1>Companies</h1>
        <p class="muted">Client companies on this installation. Platform administrators only.</p>
      </div>
      <button type="button" (click)="openAdd()" data-testid="new-company">New company</button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="tenants-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (formOpen()) {
      <app-modal title="New company" (closed)="formOpen.set(false)">
        <form (ngSubmit)="create()" data-testid="company-form">
          <div class="form-grid">
            <div class="field">
              <label for="t-code">Company code</label>
              <input id="t-code" name="code" [(ngModel)]="form.code" placeholder="EAST" required />
            </div>
            <div class="field">
              <label for="t-name">Company name</label>
              <input
                id="t-name"
                name="name"
                [(ngModel)]="form.name"
                placeholder="East Transport"
                required
              />
            </div>
            <div class="field">
              <label for="t-language">Default language</label>
              <select id="t-language" name="defaultLanguage" [(ngModel)]="form.defaultLanguage">
                <option value="en">English</option>
                <option value="bn">Bangla</option>
              </select>
            </div>
          </div>
          <p class="muted" style="font-size:12px">
            The company starts empty. Create its first company administrator from the Users screen
            after switching to that company code.
          </p>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-company">
              Create company
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (loading()) {
      <p class="loading">Loading companies...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No companies provisioned.</p>
    } @else {
      <table data-testid="tenants-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Name</th>
            <th>Default language</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.code }}</td>
              <td>{{ row.name }}</td>
              <td>{{ row.defaultLanguage }}</td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class TenantsPage {
  private readonly api = inject(ApiService);

  protected readonly rows = signal<TenantRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly formOpen = signal(false);
  protected form = { code: '', name: '', defaultLanguage: 'en' };

  constructor() {
    void this.load();
  }

  protected openAdd(): void {
    this.form = { code: '', name: '', defaultLanguage: 'en' };
    this.error.set('');
    this.formOpen.set(true);
  }

  protected async create(): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await this.api.post('/api/v1/tenants', {
        code: this.form.code,
        name: this.form.name,
        defaultLanguage: this.form.defaultLanguage,
      });
      this.notice.set(`${this.form.name} created as ${this.form.code.toUpperCase()}.`);
      this.formOpen.set(false);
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
      this.rows.set(await this.api.get<TenantRow[]>('/api/v1/tenants'));
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
