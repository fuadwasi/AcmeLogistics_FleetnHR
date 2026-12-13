import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AssignmentRow, DriverRow, TripRow, VehicleRow, describeError } from '../core/models';

@Component({
  selector: 'app-dispatch',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet</p>
        <h1>Dispatch</h1>
        <p class="muted">
          Assignment is refused with 409 when a licence, registration or insurance is not valid in
          Dhaka.
        </p>
      </div>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="dispatch-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    <form class="card" style="margin-bottom:16px" (ngSubmit)="assign()">
      <h2 style="font-size:15px;margin-bottom:10px">Create assignment</h2>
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
          <select id="driver" name="driverId" [(ngModel)]="form.driverId">
            <option value="">Select a driver</option>
            @for (driver of drivers(); track driver.id) {
              <option [value]="driver.id">{{ driver.nameEn }} · {{ driver.code }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="vehicle">Vehicle</label>
          <select id="vehicle" name="vehicleId" [(ngModel)]="form.vehicleId">
            <option value="">Select a vehicle</option>
            @for (vehicle of vehicles(); track vehicle.id) {
              <option [value]="vehicle.id">{{ vehicle.registration }}</option>
            }
          </select>
        </div>
        <button type="submit" [disabled]="busy()" data-testid="assign-trip">Assign</button>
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
            <th>Checked</th>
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
              <td>{{ row.checkedAtUtc.slice(0, 16).replace('T', ' ') }}</td>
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
      <p class="empty">No trips available.</p>
    } @else {
      <table data-testid="trips-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Status</th>
            <th>Planned start (Dhaka)</th>
          </tr>
        </thead>
        <tbody>
          @for (trip of trips(); track trip.id) {
            <tr>
              <td>{{ trip.reference }}</td>
              <td>
                <span class="badge" [class.ok]="trip.status === 'planned'">{{ trip.status }}</span>
              </td>
              <td>{{ trip.plannedStartUtc.slice(0, 16).replace('T', ' ') }}</td>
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
  protected readonly drivers = signal<DriverRow[]>([]);
  protected readonly vehicles = signal<VehicleRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected form = { tripId: '', driverId: '', vehicleId: '' };

  constructor() {
    void this.boot();
  }

  protected assignableTrips(): TripRow[] {
    return this.trips().filter((t) => t.status === 'planned' || t.status === 'assigned');
  }

  protected tripReference(id: string): string {
    return this.trips().find((t) => t.id === id)?.reference ?? id.slice(0, 8);
  }

  protected driverName(id: string): string {
    return this.drivers().find((d) => d.id === id)?.nameEn ?? id.slice(0, 8);
  }

  protected vehicleLabel(id: string): string {
    return this.vehicles().find((v) => v.id === id)?.registration ?? id.slice(0, 8);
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
    try {
      const [trips, drivers, vehicles] = await Promise.all([
        this.api.page<TripRow>('/api/v1/trips', { pageSize: 50 }),
        this.api.page<DriverRow>('/api/v1/drivers', { pageSize: 100 }),
        this.canAssign
          ? this.api.page<VehicleRow>('/api/v1/vehicles', { pageSize: 100 })
          : Promise.resolve({ items: [], total: 0, page: 1, pageSize: 0 }),
      ]);
      this.trips.set(trips.items);
      this.drivers.set(drivers.items);
      this.vehicles.set(vehicles.items);
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<AssignmentRow>('/api/v1/assignments', { pageSize: 50 });
      this.assignments.set(result.items);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
