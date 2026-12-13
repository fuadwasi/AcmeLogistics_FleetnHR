import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Modal } from '../core/modal';
import {
  TripDetail,
  TripRow,
  describeError,
  dhakaDateTime,
  dhakaForInput,
  dhakaInputToUtc,
} from '../core/models';
import { TripDetails } from './trip-details';

@Component({
  selector: 'app-trips',
  imports: [FormsModule, RouterLink, Modal, TripDetails],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Operations</p>
        <h1>Trips</h1>
        <p class="muted">
          Every trip in your company with its assignment and the eligibility snapshot taken when it
          was assigned.
        </p>
      </div>
      @if (canCreate) {
        <button type="button" (click)="openForm()" data-testid="new-trip">New trip</button>
      }
    </header>

    @if (error()) {
      <p class="banner error" data-testid="trips-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok" data-testid="trips-notice">{{ notice() }}</p>
    }

    @if (formOpen() && canCreate) {
      <app-modal title="New trip" (closed)="formOpen.set(false)">
        <form (ngSubmit)="create()" data-testid="trip-form">
          <div class="form-grid">
            <div class="field">
              <label for="new-trip-reference">Reference</label>
              <input
                id="new-trip-reference"
                name="reference"
                [(ngModel)]="form.reference"
                required
              />
            </div>
            <div class="field">
              <label for="new-trip-origin">Origin</label>
              <input
                id="new-trip-origin"
                name="origin"
                [(ngModel)]="form.origin"
                placeholder="Dhaka Depot"
                required
              />
            </div>
            <div class="field">
              <label for="new-trip-destination">Destination</label>
              <input
                id="new-trip-destination"
                name="destination"
                [(ngModel)]="form.destination"
                placeholder="Chattogram"
                required
              />
            </div>
            <div class="field">
              <label for="new-trip-notes">Route notes (optional)</label>
              <input
                id="new-trip-notes"
                name="notes"
                [(ngModel)]="form.notes"
                placeholder="Via Cumilla; 264 km"
              />
            </div>
            <div class="field">
              <label for="new-trip-start">Planned start (Dhaka)</label>
              <input
                id="new-trip-start"
                name="start"
                type="datetime-local"
                [(ngModel)]="form.start"
                required
              />
            </div>
            <div class="field">
              <label for="new-trip-end">Planned end (Dhaka)</label>
              <input
                id="new-trip-end"
                name="end"
                type="datetime-local"
                [(ngModel)]="form.end"
                required
              />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-trip">Create trip</button>
          </div>
        </form>
      </app-modal>
    }

    @if (detail(); as trip) {
      <app-trip-details [detail]="trip" (closed)="detail.set(null)" />
    }

    <div class="toolbar">
      <div class="field">
        <label for="trip-search">Search reference</label>
        <input id="trip-search" name="q" [(ngModel)]="query" placeholder="TRIP-2026" />
      </div>
      <div class="field">
        <label for="trip-status">Status</label>
        <select id="trip-status" name="status" [(ngModel)]="status">
          <option value="">All statuses</option>
          <option value="planned">Planned</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
    </div>

    @if (loading()) {
      <p class="loading">Loading trips...</p>
    } @else if (visible().length === 0) {
      <p class="empty">No trips match this view.</p>
    } @else {
      <table data-testid="trips-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Route</th>
            <th>Status</th>
            <th>Planned start (Dhaka)</th>
            <th>Planned end (Dhaka)</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (trip of visible(); track trip.id) {
            <tr>
              <td>{{ trip.reference }}</td>
              <td>{{ trip.origin ?? '—' }} → {{ trip.destination ?? '—' }}</td>
              <td>
                <span class="badge" [class.ok]="trip.status === 'planned'">{{ trip.status }}</span>
              </td>
              <td>{{ dhaka(trip.plannedStartUtc) }}</td>
              <td>{{ dhaka(trip.plannedEndUtc) }}</td>
              <td>
                <button
                  type="button"
                  class="ghost"
                  (click)="openDetail(trip)"
                  data-testid="trip-details"
                >
                  Details
                </button>
                @if (canCreate && (trip.status === 'planned' || trip.status === 'assigned')) {
                  <a routerLink="/dispatch">Assign</a>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class TripsPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  protected readonly canCreate = this.auth.can(['platform_admin', 'fleet_manager']);
  protected readonly rows = signal<TripRow[]>([]);
  protected readonly detail = signal<TripDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly formOpen = signal(false);

  protected query = '';
  protected status = '';
  protected form = { reference: '', origin: '', destination: '', notes: '', start: '', end: '' };

  constructor() {
    void this.load();
  }

  protected visible(): TripRow[] {
    const q = this.query.trim().toLowerCase();
    return this.rows().filter(
      (trip) =>
        (!q || trip.reference.toLowerCase().includes(q)) &&
        (!this.status || trip.status === this.status),
    );
  }

  protected dhaka(value: string | null | undefined): string {
    return dhakaDateTime(value);
  }

  protected openForm(): void {
    const now = new Date();
    const start = new Date(now.getTime() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const stamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    this.form = {
      reference: `TRIP-${stamp}-${Math.floor(Math.random() * 9000 + 1000)}`,
      origin: 'Dhaka Depot',
      destination: '',
      notes: '',
      start: dhakaForInput(start.toISOString()),
      end: dhakaForInput(end.toISOString()),
    };
    this.error.set('');
    this.formOpen.set(true);
  }

  protected async create(): Promise<void> {
    this.error.set('');
    this.busy.set(true);
    try {
      const created = await this.api.post<TripRow>('/api/v1/trips', {
        reference: this.form.reference,
        origin: this.form.origin,
        destination: this.form.destination,
        routeNotes: this.form.notes,
        plannedStartUtc: dhakaInputToUtc(this.form.start),
        plannedEndUtc: dhakaInputToUtc(this.form.end),
      });
      this.notice.set(`Trip ${created.reference} created.`);
      this.formOpen.set(false);
      await this.load();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async openDetail(trip: TripRow): Promise<void> {
    this.error.set('');
    try {
      this.detail.set(await this.api.get<TripDetail>(`/api/v1/trips/${trip.id}`));
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<TripRow>('/api/v1/trips', { pageSize: 100 });
      this.rows.set(result.items);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
