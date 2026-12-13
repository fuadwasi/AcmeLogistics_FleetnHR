import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { RuleRow, TemplateRow, describeError } from '../core/models';

@Component({
  selector: 'app-rules',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">HR letters</p>
        <h1>Rules</h1>
        <p class="muted">
          Rules are data. A rule needs approved English and Bangla templates before it can publish.
        </p>
      </div>
      <button type="button" (click)="creating.set(!creating())">
        {{ creating() ? 'Cancel' : 'New rule' }}
      </button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="rules-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok" data-testid="rules-notice">{{ notice() }}</p>
    }

    @if (creating()) {
      <form class="card" style="margin-bottom:14px" (ngSubmit)="create()">
        <div class="form-grid">
          <div class="field">
            <label for="r-name">Name</label>
            <input id="r-name" name="name" [(ngModel)]="form.name" required />
          </div>
          <div class="field">
            <label for="r-event">Event</label>
            <select id="r-event" name="eventType" [(ngModel)]="form.eventType">
              <option value="licence_expiry">Licence expiry</option>
              <option value="registration_expiry">Registration expiry</option>
              <option value="insurance_expiry">Insurance expiry</option>
              <option value="warning">Warning</option>
            </select>
          </div>
          <div class="field">
            <label for="r-doc">Document type</label>
            <select id="r-doc" name="documentType" [(ngModel)]="form.documentType">
              <option value="licence">Licence</option>
              <option value="registration">Registration</option>
              <option value="insurance">Insurance</option>
              <option value="none">None</option>
            </select>
          </div>
          <div class="field">
            <label for="r-direction">Direction</label>
            <select id="r-direction" name="direction" [(ngModel)]="form.direction">
              <option value="before">Before expiry</option>
              <option value="after">On expiry</option>
            </select>
          </div>
          <div class="field">
            <label for="r-offset">Offset days</label>
            <input id="r-offset" name="offsetDays" type="number" [(ngModel)]="form.offsetDays" />
          </div>
          <div class="field">
            <label for="r-cool">Cool-down days</label>
            <input id="r-cool" name="coolDownDays" type="number" [(ngModel)]="form.coolDownDays" />
          </div>
          <div class="field">
            <label for="r-template">Template code</label>
            <select id="r-template" name="templateCode" [(ngModel)]="form.templateCode">
              <option value="">Select a template</option>
              @for (template of templateCodes(); track template) {
                <option [value]="template">{{ template }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label for="r-recipients">Recipients (comma separated)</label>
            <input id="r-recipients" name="recipientRoles" [(ngModel)]="form.recipientRoles" />
          </div>
          <button type="submit" [disabled]="busy()">Create draft</button>
        </div>
      </form>
    }

    @if (loading()) {
      <p class="loading">Loading rules...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No rules yet.</p>
    } @else {
      <table data-testid="rules-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Event</th>
            <th class="number">Offset</th>
            <th class="number">Cool-down</th>
            <th>Template</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>
                {{ row.name }} <span class="muted">v{{ row.version }}</span>
              </td>
              <td>{{ row.eventType }}</td>
              <td class="number">{{ row.offsetDays }} d</td>
              <td class="number">{{ row.coolDownDays }} d</td>
              <td>{{ row.templateCode }}</td>
              <td>
                <span
                  class="badge"
                  [class.ok]="row.status === 'published'"
                  [class.warn]="row.status === 'draft'"
                  [class.bad]="row.status === 'disabled'"
                >
                  {{ row.status }}
                </span>
              </td>
              <td class="inline">
                <button type="button" class="ghost" (click)="validate(row)" [disabled]="busy()">
                  Validate
                </button>
                @if (row.status === 'draft') {
                  <button type="button" class="ghost" (click)="publish(row)" [disabled]="busy()">
                    Publish
                  </button>
                }
                @if (row.status === 'published') {
                  <button type="button" class="danger" (click)="disable(row)" [disabled]="busy()">
                    Disable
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
export class RulesPage {
  private readonly api = inject(ApiService);

  protected readonly rows = signal<RuleRow[]>([]);
  protected readonly templates = signal<TemplateRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly creating = signal(false);

  protected form = {
    name: '',
    eventType: 'licence_expiry',
    documentType: 'licence',
    direction: 'before',
    offsetDays: 14,
    coolDownDays: 30,
    templateCode: '',
    recipientRoles: 'driver',
  };

  constructor() {
    void this.boot();
  }

  protected templateCodes(): string[] {
    return [...new Set(this.templates().map((t) => t.code))].sort();
  }

  protected async validate(row: RuleRow): Promise<void> {
    await this.act(async () => {
      const result = await this.api.post<{
        valid: boolean;
        errors: { field: string; message: string }[];
      }>(`/api/v1/rules/${row.id}/validate`, {});
      this.notice.set(
        result.valid
          ? `${row.name} passes validation.`
          : `${row.name} has ${result.errors.length} problem(s): ` +
              result.errors.map((e) => `${e.field} ${e.message}`).join('; '),
      );
    });
  }

  protected async publish(row: RuleRow): Promise<void> {
    await this.act(async () => {
      await this.api.post(`/api/v1/rules/${row.id}/publish`, {});
      this.notice.set(`${row.name} published.`);
      await this.load();
    });
  }

  protected async disable(row: RuleRow): Promise<void> {
    await this.act(async () => {
      await this.api.post(`/api/v1/rules/${row.id}/disable`, {});
      this.notice.set(`${row.name} disabled.`);
      await this.load();
    });
  }

  protected async create(): Promise<void> {
    await this.act(async () => {
      await this.api.post('/api/v1/rules', {
        name: this.form.name,
        eventType: this.form.eventType,
        documentType: this.form.documentType,
        direction: this.form.direction,
        offsetDays: Number(this.form.offsetDays),
        coolDownDays: Number(this.form.coolDownDays),
        templateCode: this.form.templateCode,
        recipientRoles: this.form.recipientRoles,
      });
      this.notice.set('Draft rule created. Validate it before publishing.');
      this.creating.set(false);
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

  private async boot(): Promise<void> {
    await this.load();
    try {
      const templates = await this.api.page<TemplateRow>('/api/v1/templates', { pageSize: 100 });
      this.templates.set(templates.items);
      const first = templates.items[0]?.code ?? '';
      if (!this.form.templateCode) {
        this.form.templateCode = first;
      }
    } catch {
      // Template codes are optional for rendering the list.
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<RuleRow>('/api/v1/rules', { pageSize: 50 });
      this.rows.set(result.items);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
