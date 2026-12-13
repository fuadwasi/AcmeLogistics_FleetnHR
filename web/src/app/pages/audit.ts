import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { describeError } from '../core/models';

interface AuditRow {
  id: string;
  actorId: string | null;
  entity: string;
  entityId: string;
  action: string;
  occurredUtc: string;
}

@Component({
  selector: 'app-audit',
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Company administration</p>
        <h1>Audit</h1>
        <p class="muted">Every write in your company, most recent first.</p>
      </div>
    </header>

    @if (error()) {
      <p class="banner error">{{ error() }}</p>
    }

    @if (loading()) {
      <p class="loading">Loading audit entries...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No audit entries yet.</p>
    } @else {
      <table data-testid="audit-table">
        <thead>
          <tr>
            <th>When</th>
            <th>Entity</th>
            <th>Action</th>
            <th>Actor</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.occurredUtc.slice(0, 16).replace('T', ' ') }}</td>
              <td>{{ row.entity }}</td>
              <td>{{ row.action }}</td>
              <td>{{ row.actorId ? row.actorId.slice(0, 8) : 'system' }}</td>
            </tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button type="button" class="ghost" (click)="go(-1)" [disabled]="page() === 1">
          Previous
        </button>
        <span class="muted">Page {{ page() }} · {{ total() }} entries</span>
        <button type="button" class="ghost" (click)="go(1)" [disabled]="page() * 20 >= total()">
          Next
        </button>
      </div>
    }
  `,
})
export class AuditPage {
  private readonly api = inject(ApiService);

  protected readonly rows = signal<AuditRow[]>([]);
  protected readonly page = signal(1);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  constructor() {
    void this.load();
  }

  protected go(step: number): void {
    this.page.set(Math.max(1, this.page() + step));
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<AuditRow>('/api/v1/audit', {
        page: this.page(),
        pageSize: 20,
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
