import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { RuleRow, describeError } from '../core/models';

interface Candidate {
  driverId: string;
  driverName: string;
  driverNameBn: string;
  documentType: string;
  documentNumber: string;
  subjectReference: string;
  fireDate: string;
  language: string;
  wouldSend: boolean;
  suppressed: boolean;
  reason: string | null;
}

interface DryRunResult {
  rule: string;
  from: string;
  to: string;
  candidates: Candidate[];
  summary: { wouldSend: number; suppressed: number; skipped: number };
}

const today = new Date();
const iso = (date: Date) => date.toISOString().slice(0, 10);

@Component({
  selector: 'app-dry-run',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">HR letters</p>
        <h1>Dry run</h1>
        <p class="muted">
          Uses the live engine against a date range and writes nothing: no letter, outbox,
          suppression or attempt row.
        </p>
      </div>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="dry-run-error">{{ error() }}</p>
    }

    <form class="card" style="margin-bottom:16px" (ngSubmit)="run()">
      <div class="form-grid">
        <div class="field">
          <label for="rule">Published rule</label>
          <select id="rule" name="ruleId" [(ngModel)]="ruleId">
            <option value="">Select a rule</option>
            @for (rule of rules(); track rule.id) {
              <option [value]="rule.id">{{ rule.name }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="from">From</label>
          <input id="from" name="from" type="date" [(ngModel)]="from" />
        </div>
        <div class="field">
          <label for="to">To</label>
          <input id="to" name="to" type="date" [(ngModel)]="to" />
        </div>
        <button type="submit" [disabled]="busy() || !ruleId" data-testid="run-dry-run">
          Run dry run
        </button>
      </div>
    </form>

    @if (rules().length === 0) {
      <p class="empty">Publish a rule before running a dry run.</p>
    }

    @if (result(); as outcome) {
      <section class="stats" data-testid="dry-run-summary">
        <div class="stat">
          <p class="value">{{ outcome.summary.wouldSend }}</p>
          <p class="label">Would send</p>
        </div>
        <div class="stat">
          <p class="value">{{ outcome.summary.suppressed }}</p>
          <p class="label">Suppressed</p>
        </div>
        <div class="stat">
          <p class="value">{{ outcome.summary.skipped }}</p>
          <p class="label">Skipped</p>
        </div>
      </section>

      <p class="banner ok">Nothing was written or sent.</p>

      @if (outcome.candidates.length === 0) {
        <p class="empty">No candidate letters fall inside this range.</p>
      } @else {
        <table>
          <thead>
            <tr>
              <th>Driver</th>
              <th>Document</th>
              <th>Fire date</th>
              <th>Language</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            @for (row of outcome.candidates; track row.subjectReference) {
              <tr>
                <td>
                  {{ row.driverName }} <span class="muted">/ {{ row.driverNameBn }}</span>
                </td>
                <td>{{ row.documentType }} {{ row.documentNumber }}</td>
                <td>{{ row.fireDate }}</td>
                <td>{{ row.language }}</td>
                <td>
                  <span class="badge" [class.ok]="row.wouldSend" [class.warn]="row.suppressed">
                    {{ row.wouldSend ? 'send' : row.suppressed ? 'suppressed' : 'skipped' }}
                  </span>
                  @if (row.reason) {
                    <span class="muted"> {{ row.reason }}</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    }
  `,
})
export class DryRunPage {
  private readonly api = inject(ApiService);

  protected readonly rules = signal<RuleRow[]>([]);
  protected readonly result = signal<DryRunResult | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected ruleId = '';
  protected from = iso(today);
  protected to = iso(new Date(today.getTime() + 60 * 24 * 3600 * 1000));

  constructor() {
    void this.loadRules();
  }

  protected async run(): Promise<void> {
    this.error.set('');
    this.result.set(null);
    this.busy.set(true);
    try {
      const outcome = await this.api.post<DryRunResult>(`/api/v1/rules/${this.ruleId}/dry-run`, {
        from: this.from,
        to: this.to,
        driverId: null,
        vehicleId: null,
      });
      this.result.set(outcome);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async loadRules(): Promise<void> {
    try {
      const result = await this.api.page<RuleRow>('/api/v1/rules', { pageSize: 50 });
      const published = result.items.filter((rule) => rule.status === 'published');
      this.rules.set(published);
      this.ruleId = published[0]?.id ?? '';
    } catch (error) {
      this.error.set(describeError(error));
    }
  }
}
