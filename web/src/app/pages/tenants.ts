import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { TenantRow, describeError } from '../core/models';

@Component({
  selector: 'app-tenants',
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Platform</p>
        <h1>Companies</h1>
        <p class="muted">Client companies on this installation. Platform administrators only.</p>
      </div>
    </header>

    @if (error()) {
      <p class="banner error">{{ error() }}</p>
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
  protected readonly error = signal('');

  constructor() {
    this.api
      .get<TenantRow[]>('/api/v1/tenants')
      .then((rows) => this.rows.set(rows))
      .catch((error) => this.error.set(describeError(error)))
      .finally(() => this.loading.set(false));
  }
}
