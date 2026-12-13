import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Modal } from '../core/modal';
import {
  AssignmentRow,
  TripRow,
  describeError,
  dhakaDateTime,
  dhakaForInput,
  dhakaInputToUtc,
} from '../core/models';

interface DriverOption {
  id: string;
  nameEn: string;
  nameBn: string;
  code: string;
  licenceStatus: string;
  eligible: boolean;
  reason: string | null;
}

interface VehicleOption {
  id: string;
  registration: string;
  registrationStatus: string;
  insuranceStatus: string;
  eligible: boolean;
  reason: string | null;
}

interface DispatchOptions {
  drivers: DriverOption[];
  vehicles: VehicleOption[];
  driversHidden: number;
  vehiclesHidden: number;
}

interface EligibilityDocuments {
  type: string;
  status: string;
  expiryDate: string | null;
  reason: string | null;
}

interface TripDetail {
  id: string;
  reference: string;
  status: string;
  plannedStartUtc: string;
  plannedEndUtc: string;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  assignment: {
    id: string;
    status: string;
    checkedAtUtc: string;
    driverId: string;
    driverName: string | null;
    driverCode: string | null;
    vehicleId: string;
    vehicleRegistration: string | null;
    eligibility: {
      isEligible: boolean;
      checkedAtDhaka: string;
      documents: EligibilityDocuments[];
    } | null;
  } | null;
}

@Component({
  selector: 'app-dispatch',
  imports: [FormsModule, Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet</p>
        <h1>Dispatch</h1>
        <p class="muted">
          Drivers and vehicles with an invalid document are hidden from the assignment lists.
        </p>
      </div>
      <button type="button" (click)="openTripForm()" data-testid="new-trip">New trip</button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="dispatch-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok" data-testid="dispatch-notice">{{ notice() }}</p>
    }

    @if (tripFormOpen()) {
      <app-modal title="New trip" (closed)="tripFormOpen.set(false)">
        <form (ngSubmit)="createTrip()" data-testid="trip-form">
          <div class="form-grid">
            <div class="field">
              <label for="trip-reference">Reference</label>
              <input
                id="trip-reference"
                name="reference"
                [(ngModel)]="tripForm.reference"
                required
              />
            </div>
            <div class="field">
              <label for="trip-start">Planned start (Dhaka)</label>
              <input
                id="trip-start"
                name="start"
                type="datetime-local"
                [(ngModel)]="tripForm.start"
                required
              />
            </div>
            <div class="field">
              <label for="trip-end">Planned end (Dhaka)</label>
              <input
                id="trip-end"
                name="end"
                type="datetime-local"
                [(ngModel)]="tripForm.end"
                required
              />
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="tripFormOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-trip">Create trip</button>
          </div>
        </form>
      </app-modal>
    }

    @if (detail(); as trip) {
      <app-modal [title]="'Trip ' + trip.reference" (closed)="detail.set(null)">
        <div data-testid="trip-detail">
          <div class="stats" style="margin-bottom:14px">
            <div class="stat">
              <p class="value" style="font-size:18px">{{ trip.status }}</p>
              <p class="label">Status</p>
            </div>
            <div class="stat">
              <p class="value" style="font-size:14px">{{ dhaka(trip.plannedStartUtc) }}</p>
              <p class="label">Planned start (Dhaka)</p>
            </div>
            <div class="stat">
              <p class="value" style="font-size:14px">{{ dhaka(trip.plannedEndUtc) }}</p>
              <p class="label">Planned end (Dhaka)</p>
            </div>
          </div>

          @if (trip.assignment; as assigned) {
            <h3 style="font-size:14px;margin-bottom:8px">Assignment</h3>
            <table>
              <tbody>
                <tr>
                  <th>Driver</th>
                  <td>{{ assigned.driverName }} · {{ assigned.driverCode }}</td>
                </tr>
                <tr>
                  <th>Vehicle</th>
                  <td>{{ assigned.vehicleRegistration }}</td>
                </tr>
                <tr>
                  <th>Status</th>
                  <td>{{ assigned.status }}</td>
                </tr>
                <tr>
                  <th>Checked (Dhaka)</th>
                  <td>{{ dhaka(assigned.checkedAtUtc) }}</td>
                </tr>
              </tbody>
            </table>

            @if (assigned.eligibility; as eligibility) {
              <h3 style="font-size:14px;margin:14px 0 8px">Eligibility snapshot</h3>
              <table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Status</th>
                    <th>Expiry</th>
                  </tr>
                </thead>
                <tbody>
                  @for (document of eligibility.documents; track document.type) {
                    <tr>
                      <td>{{ document.type }}</td>
                      <td>
                        <span
                          class="badge"
                          [class.ok]="document.status === 'valid'"
                          [class.warn]="document.status === 'expiring'"
                          [class.bad]="
                            document.status !== 'valid' && document.status !== 'expiring'
                          "
                        >
                          {{ document.status }}
                        </span>
                      </td>
                      <td>{{ document.expiryDate ?? '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          } @else {
            <p class="empty">This trip has no assignment yet.</p>
          }

          <div class="modal-actions">
            <button type="button" class="ghost" (click)="detail.set(null)">Close</button>
          </div>
        </div>
      </app-modal>
    }

    <form class="card" style="margin-bottom:16px" (ngSubmit)="assign()">
      <h2 style="font-size:15px;margin-bottom:10px">Create assignment</h2>
      @if (drivers().length === 0 || vehicles().length === 0) {
        <p class="banner error" data-testid="no-eligible">
          No eligible {{ drivers().length === 0 ? 'driver' : 'vehicle' }} is available. Record a
          valid licence{{ drivers().length === 0 ? '' : ', registration and insurance' }} first.
        </p>
      } @else {
        <p class="muted" style="font-size:12px;margin-bottom:10px">
          {{ options()?.driversHidden ?? 0 }} driver(s) and
          {{ options()?.vehiclesHidden ?? 0 }} vehicle(s) are hidden because a document is missing
          or expired.
        </p>
      }
      <div class="form-grid">
        <div class="field">
          <label for="trip">Trip</label>
          <select id="trip" name="tripId" [(ngModel)]="form.tripId">
            <option value="">Select a trip</option>
            @for (trip of assignableTrips(); track trip.id) {
              <option [value]="trip.id">{{ trip.reference }} · {{ trip.status }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="driver">Driver</label>
          <select
            id="driver"
            name="driverId"
            [(ngModel)]="form.driverId"
            data-testid="driver-select"
          >
            <option value="">Select a driver</option>
            @for (driver of drivers(); track driver.id) {
              <option [value]="driver.id">{{ driver.nameEn }} · {{ driver.code }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="vehicle">Vehicle</label>
          <select
            id="vehicle"
            name="vehicleId"
            [(ngModel)]="form.vehicleId"
            data-testid="vehicle-select"
          >
            <option value="">Select a vehicle</option>
            @for (vehicle of vehicles(); track vehicle.id) {
              <option [value]="vehicle.id">{{ vehicle.registration }}</option>
            }
          </select>
        </div>
        <button
          type="submit"
          [disabled]="busy() || drivers().length === 0 || vehicles().length === 0"
          data-testid="assign-trip"
        >
          Assign
        </button>
      </div>
    </form>

    <h2 style="font-size:15px;margin:0 0 8px">Active assignments</h2>
    @if (loading()) {
      <p class="loading">Loading assignments...</p>
    } @else if (assignments().length === 0) {
      <p class="empty">No assignments yet.</p>
    } @else {
      <table data-testid="assignments-table">
        <thead>
          <tr>
            <th>Trip</th>
            <th>Driver</th>
            <th>Vehicle</th>
            <th>Status</th>
            <th>Checked (Dhaka)</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (row of assignments(); track row.id) {
            <tr>
              <td>{{ tripReference(row.tripId) }}</td>
              <td>{{ driverName(row.driverId) }}</td>
              <td>{{ vehicleLabel(row.vehicleId) }}</td>
              <td>
                <span class="badge" [class.ok]="row.status === 'active'">{{ row.status }}</span>
              </td>
              <td>{{ dhaka(row.checkedAtUtc) }}</td>
              <td>
                @if (row.status === 'active') {
                  <button type="button" class="danger" (click)="cancel(row)" [disabled]="busy()">
                    Cancel
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    }

    <h2 style="font-size:15px;margin:20px 0 8px">Trips</h2>
    @if (trips().length === 0) {
      <p class="empty">No trips yet. Create one with New trip.</p>
    } @else {
      <table data-testid="trips-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Status</th>
            <th>Planned start (Dhaka)</th>
            <th>Planned end (Dhaka)</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (trip of trips(); track trip.id) {
            <tr>
              <td>{{ trip.reference }}</td>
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
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class DispatchPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  protected readonly canAssign = this.auth.can(['platform_admin', 'fleet_manager']);
  protected readonly assignments = signal<AssignmentRow[]>([]);
  protected readonly trips = signal<TripRow[]>([]);
  protected readonly options = signal<DispatchOptions | null>(null);
  protected readonly drivers = signal<DriverOption[]>([]);
  protected readonly vehicles = signal<VehicleOption[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly tripFormOpen = signal(false);
  protected readonly detail = signal<TripDetail | null>(null);

  protected form = { tripId: '', driverId: '', vehicleId: '' };
  protected tripForm = { reference: '', start: '', end: '' };

  constructor() {
    void this.boot();
  }

  protected dhaka(value: string | null | undefined): string {
    return dhakaDateTime(value);
  }

  protected assignableTrips(): TripRow[] {
    return this.trips().filter((t) => t.status === 'planned' || t.status === 'assigned');
  }

  protected tripReference(id: string): string {
    return this.trips().find((t) => t.id === id)?.reference ?? id.slice(0, 8);
  }

  protected driverName(id: string): string {
    return this.options()?.drivers.find((d) => d.id === id)?.nameEn ?? id.slice(0, 8);
  }

  protected vehicleLabel(id: string): string {
    return this.options()?.vehicles.find((v) => v.id === id)?.registration ?? id.slice(0, 8);
  }

  protected openTripForm(): void {
    const now = new Date();
    const start = new Date(now.getTime() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const stamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    this.tripForm = {
      reference: `TRIP-${stamp}-${Math.floor(Math.random() * 9000 + 1000)}`,
      start: dhakaForInput(start.toISOString()),
      end: dhakaForInput(end.toISOString()),
    };
    this.error.set('');
    this.tripFormOpen.set(true);
  }

  protected async createTrip(): Promise<void> {
    this.error.set('');
    this.busy.set(true);
    try {
      const created = await this.api.post<TripRow>('/api/v1/trips', {
        reference: this.tripForm.reference,
        plannedStartUtc: dhakaInputToUtc(this.tripForm.start),
        plannedEndUtc: dhakaInputToUtc(this.tripForm.end),
      });
      this.notice.set(`Trip ${created.reference} created.`);
      this.tripFormOpen.set(false);
      this.form.tripId = created.id;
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

  protected async assign(): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await this.api.post('/api/v1/assignments', {
        tripId: this.form.tripId,
        driverId: this.form.driverId,
        vehicleId: this.form.vehicleId,
      });
      this.notice.set('Assignment created.');
      this.form = { tripId: '', driverId: '', vehicleId: '' };
      await this.load();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async cancel(row: AssignmentRow): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await this.api.delete(`/api/v1/assignments/${row.id}`);
      this.notice.set('Assignment cancelled.');
      await this.load();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async boot(): Promise<void> {
    await this.load();
    await this.loadOptions();
  }

  private async loadOptions(): Promise<void> {
    try {
      const options = await this.api.get<DispatchOptions>('/api/v1/dispatch/options');
      this.options.set(options);
      this.drivers.set(options.drivers.filter((d) => d.eligible));
      this.vehicles.set(options.vehicles.filter((v) => v.eligible));
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [assignments, trips] = await Promise.all([
        this.api.page<AssignmentRow>('/api/v1/assignments', { pageSize: 50 }),
        this.api.page<TripRow>('/api/v1/trips', { pageSize: 100 }),
      ]);
      this.assignments.set(assignments.items);
      this.trips.set(trips.items);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
