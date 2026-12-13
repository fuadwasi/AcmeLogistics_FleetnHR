import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Modal } from '../core/modal';
import { DriverRow, RuleRow, TemplateRow, describeError, dhakaDateTime } from '../core/models';

interface WarningRow {
  id: string;
  driverId: string;
  driverName: string | null;
  driverCode: string | null;
  reason: string;
  createdAtUtc: string;
}

@Component({
  selector: 'app-rules',
  imports: [FormsModule, Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">HR letters</p>
        <h1>Rules</h1>
        <p class="muted">
          Rules are data. A rule needs approved English and Bangla templates before it can publish.
        </p>
      </div>
      <button type="button" (click)="openAdd()" data-testid="new-rule">New rule</button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="rules-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok" data-testid="rules-notice">{{ notice() }}</p>
    }

    @if (formOpen()) {
      <app-modal
        [title]="editing() ? 'Edit draft rule' : 'New rule'"
        (closed)="formOpen.set(false)"
      >
        <form (ngSubmit)="save()" data-testid="rule-form">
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
              <input
                id="r-cool"
                name="coolDownDays"
                type="number"
                [(ngModel)]="form.coolDownDays"
              />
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
          </div>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-rule">
              {{ editing() ? 'Save draft' : 'Create draft' }}
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (versions().length > 0) {
      <app-modal title="Rule versions" (closed)="versions.set([])">
        <table data-testid="versions-table">
          <thead>
            <tr>
              <th class="number">Version</th>
              <th>Status</th>
              <th>Published</th>
            </tr>
          </thead>
          <tbody>
            @for (version of versions(); track version.id) {
              <tr>
                <td class="number">{{ version.version }}</td>
                <td>
                  <span class="badge">{{ version.status }}</span>
                </td>
                <td>{{ version.publishedAtUtc ? dhaka(version.publishedAtUtc) : '—' }}</td>
              </tr>
            }
          </tbody>
        </table>
        <div class="modal-actions">
          <button type="button" class="ghost" (click)="versions.set([])">Close</button>
        </div>
      </app-modal>
    }

    @if (disableTarget(); as target) {
      <app-modal title="Disable rule" (closed)="disableTarget.set(null)">
        <form (ngSubmit)="confirmDisable()" data-testid="disable-form">
          <div class="field">
            <label for="disable-reason">Reason</label>
            <input id="disable-reason" name="reason" [(ngModel)]="disableReason" required />
          </div>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="disableTarget.set(null)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="confirm-disable">
              Disable {{ target.name }}
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (warningFormOpen()) {
      <app-modal title="Record a warning" (closed)="warningFormOpen.set(false)">
        <form (ngSubmit)="createWarning()" data-testid="warning-form">
          <div class="form-grid">
            <div class="field">
              <label for="w-driver">Driver</label>
              <select id="w-driver" name="driverId" [(ngModel)]="warningForm.driverId">
                <option value="">Select a driver</option>
                @for (driver of drivers(); track driver.id) {
                  <option [value]="driver.id">{{ driver.nameEn }} · {{ driver.code }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="w-reason">Reason</label>
              <input id="w-reason" name="reason" [(ngModel)]="warningForm.reason" required />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="warningFormOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-warning">
              Record warning
            </button>
          </div>
        </form>
      </app-modal>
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
                  [class.bad]="row.status === 'disabled' || row.status === 'superseded'"
                >
                  {{ row.status }}
                </span>
              </td>
              <td class="inline">
                @if (row.status === 'draft') {
                  <button
                    type="button"
                    class="ghost"
                    (click)="openEdit(row)"
                    data-testid="edit-rule"
                  >
                    Edit
                  </button>
                  <button type="button" class="ghost" (click)="validate(row)">Validate</button>
                  <button
                    type="button"
                    class="ghost"
                    (click)="publish(row)"
                    data-testid="publish-rule"
                  >
                    Publish
                  </button>
                }
                @if (row.status === 'published') {
                  <button type="button" class="ghost" (click)="run(row)" data-testid="run-rule">
                    Run
                  </button>
                  <button
                    type="button"
                    class="ghost"
                    (click)="newVersion(row)"
                    data-testid="new-version"
                  >
                    New version
                  </button>
                  <button
                    type="button"
                    class="danger"
                    (click)="disableTarget.set(row)"
                    data-testid="disable-rule"
                  >
                    Disable
                  </button>
                }
                <button
                  type="button"
                  class="ghost"
                  (click)="openVersions(row)"
                  data-testid="rule-history"
                >
                  History
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }

    <header class="page-head" style="margin-top:28px">
      <div>
        <h2 style="font-size:17px">Warnings</h2>
        <p class="muted">
          A warning rule issues one letter per episode below. Record an episode, then run the
          warning rule.
        </p>
      </div>
      <button type="button" (click)="openWarning()" data-testid="new-warning">
        Record warning
      </button>
    </header>

    @if (warnings().length === 0) {
      <p class="empty">No warning episodes yet.</p>
    } @else {
      <table data-testid="warnings-table">
        <thead>
          <tr>
            <th>Driver</th>
            <th>Employee ID</th>
            <th>Reason</th>
            <th>Recorded (Dhaka)</th>
          </tr>
        </thead>
        <tbody>
          @for (row of warnings(); track row.id) {
            <tr>
              <td>{{ row.driverName ?? '—' }}</td>
              <td>{{ row.driverCode ?? '—' }}</td>
              <td>{{ row.reason }}</td>
              <td>{{ dhaka(row.createdAtUtc) }}</td>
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
  protected readonly warnings = signal<WarningRow[]>([]);
  protected readonly templates = signal<TemplateRow[]>([]);
  protected readonly drivers = signal<DriverRow[]>([]);
  protected readonly versions = signal<RuleRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly formOpen = signal(false);
  protected readonly warningFormOpen = signal(false);
  protected readonly editing = signal<RuleRow | null>(null);
  protected readonly disableTarget = signal<RuleRow | null>(null);

  protected disableReason = '';
  protected warningForm = { driverId: '', reason: '' };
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

  protected dhaka(value: string | null | undefined): string {
    return dhakaDateTime(value);
  }

  protected templateCodes(): string[] {
    return [...new Set(this.templates().map((t) => t.code))].sort();
  }

  protected openAdd(): void {
    this.editing.set(null);
    this.form = {
      name: '',
      eventType: 'licence_expiry',
      documentType: 'licence',
      direction: 'before',
      offsetDays: 14,
      coolDownDays: 30,
      templateCode: this.templateCodes()[0] ?? '',
      recipientRoles: 'driver',
    };
    this.formOpen.set(true);
  }

  protected openEdit(row: RuleRow): void {
    this.editing.set(row);
    this.form = {
      name: row.name,
      eventType: row.eventType,
      documentType: row.documentType,
      direction: row.direction,
      offsetDays: row.offsetDays,
      coolDownDays: row.coolDownDays,
      templateCode: row.templateCode,
      recipientRoles: row.recipientRoles,
    };
    this.formOpen.set(true);
  }

  protected async save(): Promise<void> {
    const editing = this.editing();
    await this.act(async () => {
      const body = {
        name: this.form.name,
        eventType: this.form.eventType,
        documentType: this.form.documentType,
        direction: this.form.direction,
        offsetDays: Number(this.form.offsetDays),
        coolDownDays: Number(this.form.coolDownDays),
        templateCode: this.form.templateCode,
        recipientRoles: this.form.recipientRoles,
      };
      if (editing) {
        await this.api.put(`/api/v1/rules/${editing.id}`, body);
        this.notice.set(`${this.form.name} saved.`);
      } else {
        await this.api.post('/api/v1/rules', body);
        this.notice.set('Draft rule created. Validate it before publishing.');
      }
      this.formOpen.set(false);
      await this.load();
    });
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

  protected async run(row: RuleRow): Promise<void> {
    await this.act(async () => {
      const today = new Date().toISOString().slice(0, 10);
      const result = await this.api.post<{ issued: number; suppressed: number; skipped: number }>(
        `/api/v1/rules/${row.id}/run`,
        { from: today, to: today },
      );
      this.notice.set(
        `${row.name}: issued ${result.issued}, suppressed ${result.suppressed}, skipped ${result.skipped}.`,
      );
      await this.load();
    });
  }

  protected async newVersion(row: RuleRow): Promise<void> {
    await this.act(async () => {
      await this.api.post(`/api/v1/rules/${row.id}/new-version`, {});
      this.notice.set(`Draft version ${row.version + 1} created for ${row.name}.`);
      await this.load();
    });
  }

  protected async openVersions(row: RuleRow): Promise<void> {
    await this.act(async () => {
      this.versions.set(await this.api.get<RuleRow[]>(`/api/v1/rules/${row.id}/versions`));
    });
  }

  protected async confirmDisable(): Promise<void> {
    const target = this.disableTarget();
    if (!target) return;
    await this.act(async () => {
      await this.api.post(`/api/v1/rules/${target.id}/disable`, { reason: this.disableReason });
      this.notice.set(`${target.name} disabled.`);
      this.disableTarget.set(null);
      this.disableReason = '';
      await this.load();
    });
  }

  protected openWarning(): void {
    this.warningForm = { driverId: '', reason: '' };
    this.warningFormOpen.set(true);
  }

  protected async createWarning(): Promise<void> {
    await this.act(async () => {
      await this.api.post('/api/v1/warnings', {
        driverId: this.warningForm.driverId,
        reason: this.warningForm.reason,
      });
      this.notice.set('Warning recorded. Run the warning rule to issue the letter.');
      this.warningFormOpen.set(false);
      await this.loadWarnings();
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
    await this.loadWarnings();
    try {
      const templates = await this.api.page<TemplateRow>('/api/v1/templates', { pageSize: 100 });
      this.templates.set(templates.items);
      const drivers = await this.api.page<DriverRow>('/api/v1/drivers', { pageSize: 100 });
      this.drivers.set(drivers.items);
    } catch {
      // Lists still render without template codes or drivers.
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

  private async loadWarnings(): Promise<void> {
    try {
      const result = await this.api.page<WarningRow>('/api/v1/warnings', { pageSize: 20 });
      this.warnings.set(result.items);
    } catch {
      // Warnings are optional for rendering the rules list.
    }
  }
}
