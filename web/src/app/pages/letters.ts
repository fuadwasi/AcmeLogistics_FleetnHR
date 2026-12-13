import { Component, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../core/api.service';
import { Modal } from '../core/modal';
import { LetterRow, describeError } from '../core/models';

interface Delivery {
  id: string;
  recipientRole: string;
  recipientEmail: string;
  status: string;
  attempts: number;
  lastError: string | null;
  sentAtUtc: string | null;
}

interface LetterDetail {
  letter: LetterRow & { body: string; ruleId: string };
  attempts: Delivery[];
}

@Component({
  selector: 'app-letters',
  imports: [Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">HR letters</p>
        <h1>Letters</h1>
        <p class="muted">Rendered letters in the driver's language, with delivery attempts.</p>
      </div>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="letters-error">{{ error() }}</p>
    }

    @if (printView(); as sheet) {
      <app-modal [title]="'Print: ' + sheet.name" (closed)="closePrint()">
        <iframe
          [src]="sheet.url"
          title="Print view"
          style="width:100%;height:65vh;border:1px solid var(--line)"
        ></iframe>
        <div class="modal-actions">
          <button type="button" class="ghost" (click)="closePrint()">Close</button>
        </div>
      </app-modal>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    <div class="split" style="display:grid;grid-template-columns:1.3fr 1fr;gap:14px">
      <section>
        @if (loading()) {
          <p class="loading">Loading letters...</p>
        } @else if (rows().length === 0) {
          <p class="empty">No letters have been issued yet. Run a rule to create one.</p>
        } @else {
          <table data-testid="letters-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Language</th>
                <th>Status</th>
                <th>Issued</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr>
                  <td>{{ row.subject }}</td>
                  <td>{{ row.language }}</td>
                  <td>
                    <span class="badge" [class.ok]="row.status === 'sent'">{{ row.status }}</span>
                  </td>
                  <td>{{ row.issuedAtUtc.slice(0, 10) }}</td>
                  <td>
                    <button type="button" class="ghost" (click)="open(row)">Open</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>

      <aside>
        @if (detail(); as selected) {
          <div class="card" data-testid="letter-detail">
            <h2 style="font-size:15px">{{ selected.letter.subject }}</h2>
            <p class="muted">{{ selected.letter.language }} · {{ selected.letter.status }}</p>
            <p style="white-space:pre-wrap" data-testid="letter-body">{{ selected.letter.body }}</p>

            <h3 style="font-size:13px;margin-top:14px">Delivery attempts</h3>
            @if (selected.attempts.length === 0) {
              <p class="muted">No outbox row.</p>
            } @else {
              <table>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th class="number">Attempts</th>
                    <th>Error</th>
                  </tr>
                </thead>
                <tbody>
                  @for (attempt of selected.attempts; track attempt.id) {
                    <tr>
                      <td>{{ attempt.status }}</td>
                      <td class="number">{{ attempt.attempts }}</td>
                      <td>{{ attempt.lastError ?? '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }

            <p style="margin-top:12px">
              <button
                type="button"
                (click)="print()"
                [disabled]="busy()"
                data-testid="print-letter"
              >
                Print view
              </button>
              <button
                type="button"
                class="ghost"
                (click)="resend()"
                [disabled]="busy()"
                data-testid="resend-letter"
              >
                Resend
              </button>
            </p>
          </div>
        } @else {
          <p class="empty">Select a letter to see its body and delivery history.</p>
        }
      </aside>
    </div>
  `,
})
export class LettersPage {
  private readonly api = inject(ApiService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly rows = signal<LetterRow[]>([]);
  protected readonly detail = signal<LetterDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly printView = signal<{
    url: SafeResourceUrl;
    objectUrl: string;
    name: string;
  } | null>(null);

  constructor() {
    void this.load();
  }

  protected async open(row: LetterRow): Promise<void> {
    this.error.set('');
    this.notice.set('');
    try {
      this.detail.set(await this.api.get<LetterDetail>(`/api/v1/letters/${row.id}`));
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  protected async print(): Promise<void> {
    const selected = this.detail();
    if (!selected) return;

    this.error.set('');
    try {
      const blob = await this.api.getBlob(`/api/v1/letters/${selected.letter.id}/print`);
      const objectUrl = URL.createObjectURL(blob);
      this.closePrint();
      this.printView.set({
        url: this.sanitizer.bypassSecurityTrustResourceUrl(objectUrl),
        objectUrl,
        name: selected.letter.subject,
      });
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  protected closePrint(): void {
    const current = this.printView();
    if (current) {
      URL.revokeObjectURL(current.objectUrl);
      this.printView.set(null);
    }
  }

  protected async resend(): Promise<void> {
    const selected = this.detail();
    if (!selected) {
      return;
    }

    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.post(`/api/v1/letters/${selected.letter.id}/resend`, {
        reason: 'resend from console',
      });
      this.notice.set('Letter queued for another delivery attempt.');
      await this.open(selected.letter);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<LetterRow>('/api/v1/letters', { pageSize: 20 });
      this.rows.set(result.items);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
