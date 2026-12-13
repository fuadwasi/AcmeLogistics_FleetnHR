import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Modal } from '../core/modal';
import { TemplateRow, describeError } from '../core/models';

@Component({
  selector: 'app-templates',
  imports: [FormsModule, Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">HR letters</p>
        <h1>Templates</h1>
        <p class="muted">
          Plain-text templates. A rule needs an approved English and Bangla template before it can
          publish.
        </p>
      </div>
      <button type="button" (click)="openForm()" data-testid="new-template">New template</button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="templates-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok" data-testid="templates-notice">{{ notice() }}</p>
    }

    @if (formOpen()) {
      <app-modal title="New template version" (closed)="formOpen.set(false)">
        <form (ngSubmit)="create()" data-testid="template-form">
          <div class="form-grid">
            <div class="field">
              <label for="t-code">Code</label>
              <input
                id="t-code"
                name="code"
                [(ngModel)]="form.code"
                placeholder="LICENCE_WARNING"
                required
              />
            </div>
            <div class="field">
              <label for="t-language">Language</label>
              <select id="t-language" name="language" [(ngModel)]="form.language">
                <option value="en">English</option>
                <option value="bn">Bangla</option>
              </select>
            </div>
            <div class="field">
              <label for="t-subject">Subject template</label>
              <input id="t-subject" name="subject" [(ngModel)]="form.subjectTemplate" required />
            </div>
            <div class="field">
              <label for="t-body">Body template</label>
              <textarea
                id="t-body"
                name="body"
                [(ngModel)]="form.bodyTemplate"
                rows="4"
                required
              ></textarea>
            </div>
          </div>
          <p class="muted" style="font-size:12px">
            Placeholders are plain text, for example {{ '{{DriverName}}' }} or
            {{ '{{ExpiryDate}}' }}.
          </p>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-template">
              Create version
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (loading()) {
      <p class="loading">Loading templates...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No templates yet.</p>
    } @else {
      <table data-testid="templates-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Language</th>
            <th class="number">Version</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.code }}</td>
              <td>{{ row.language }}</td>
              <td class="number">{{ row.version }}</td>
              <td>
                <span class="badge" [class.ok]="row.isApproved" [class.warn]="!row.isApproved">
                  {{ row.isApproved ? 'approved' : 'draft' }}
                </span>
              </td>
              <td>
                @if (!row.isApproved) {
                  <button type="button" class="ghost" (click)="approve(row)" [disabled]="busy()">
                    Approve
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class TemplatesPage {
  private readonly api = inject(ApiService);

  protected readonly rows = signal<TemplateRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly formOpen = signal(false);
  protected form = { code: '', language: 'en', subjectTemplate: '', bodyTemplate: '' };

  constructor() {
    void this.load();
  }

  protected openForm(): void {
    this.form = { code: '', language: 'en', subjectTemplate: '', bodyTemplate: '' };
    this.formOpen.set(true);
  }

  protected async create(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.post('/api/v1/templates', {
        code: this.form.code,
        language: this.form.language,
        subjectTemplate: this.form.subjectTemplate,
        bodyTemplate: this.form.bodyTemplate,
      });
      this.notice.set('Template version created. Approve it before publishing a rule.');
      this.formOpen.set(false);
      await this.load();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async approve(row: TemplateRow): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.post(`/api/v1/templates/${row.id}/approve`, {});
      this.notice.set(`${row.code} ${row.language} v${row.version} approved.`);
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
      const result = await this.api.page<TemplateRow>('/api/v1/templates', { pageSize: 100 });
      this.rows.set(result.items);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
