import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AssignmentRow, TripDetail, TripRow, describeError, dhakaDateTime } from '../core/models';
import { TripDetails } from './trip-details';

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

@Component({
  selector: 'app-dispatch',
  imports: [FormsModule, RouterLink, TripDetails],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet</p>
        <h1>Dispatch</h1>
        <p class="muted">
          Drivers and vehicles with an invalid document are hidden from the assignment lists.
        </p>
      </div>
      <a routerLink="/trips">Create or review trips</a>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="dispatch-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok" data-testid="dispatch-notice">{{ notice() }}</p>
    }

    @if (detail(); as trip) {
      <app-trip-details [detail]="trip" (closed)="detail.set(null)" />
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
              <option [value]="trip.id">{{ tripLabel(trip) }}</option>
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
      <p class="empty">No trips yet. Create one on the Trips screen.</p>
    } @else {
      <table data-testid="trips-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Route</th>
            <th>Status</th>
            <th>Planned start (Dhaka)</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (trip of trips(); track trip.id) {
            <tr>
              <td>{{ trip.reference }}</td>
              <td>{{ route(trip) }}</td>
              <td>
                <span class="badge" [class.ok]="trip.status === 'planned'">{{ trip.status }}</span>
              </td>
              <td>{{ dhaka(trip.plannedStartUtc) }}</td>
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
  protected readonly detail = signal<TripDetail | null>(null);

  protected form = { tripId: '', driverId: '', vehicleId: '' };

  constructor() {
    void this.boot();
  }

  protected dhaka(value: string | null | undefined): string {
    return dhakaDateTime(value);
  }

  protected route(trip: TripRow): string {
    if (!trip.origin || !trip.destination) {
      return '—';
    }

    return `${trip.origin} → ${trip.destination}`;
  }

  protected tripLabel(trip: TripRow): string {
    return trip.origin && trip.destination
      ? `${trip.reference} · ${trip.origin} → ${trip.destination}`
      : trip.reference;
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
