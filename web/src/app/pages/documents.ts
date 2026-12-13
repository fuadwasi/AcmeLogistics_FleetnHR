import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { DocumentRow, DriverRow, VehicleRow, describeError } from '../core/models';

@Component({
  selector: 'app-documents',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet</p>
        <h1>Documents</h1>
        <p class="muted">
          Licences, registrations and insurance. Status is calculated in Dhaka time.
        </p>
      </div>
      @if (canCreate) {
        <button type="button" (click)="creating.set(!creating())">
          {{ creating() ? 'Cancel' : 'New document' }}
        </button>
      }
    </header>

    @if (error()) {
      <p class="banner error" data-testid="documents-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (creating() && canCreate) {
      <form class="card" style="margin-bottom:14px" (ngSubmit)="create()">
        <div class="form-grid">
          <div class="field">
            <label for="doc-type">Type</label>
            <select id="doc-type" name="documentType" [(ngModel)]="form.documentType">
              <option value="licence">Licence</option>
              <option value="registration">Registration</option>
              <option value="insurance">Insurance</option>
            </select>
          </div>
          @if (form.documentType === 'licence') {
            <div class="field">
              <label for="doc-driver">Driver</label>
              <select id="doc-driver" name="driverId" [(ngModel)]="form.driverId">
                <option value="">Select a driver</option>
                @for (driver of drivers(); track driver.id) {
                  <option [value]="driver.id">{{ driver.nameEn }} · {{ driver.code }}</option>
                }
              </select>
            </div>
          } @else {
            <div class="field">
              <label for="doc-vehicle">Vehicle</label>
              <select id="doc-vehicle" name="vehicleId" [(ngModel)]="form.vehicleId">
                <option value="">Select a vehicle</option>
                @for (vehicle of vehicles(); track vehicle.id) {
                  <option [value]="vehicle.id">{{ vehicle.registration }}</option>
                }
              </select>
            </div>
          }
          <div class="field">
            <label for="doc-number">Number</label>
            <input id="doc-number" name="number" [(ngModel)]="form.number" required />
          </div>
          <div class="field">
            <label for="doc-issue">Issue date</label>
            <input
              id="doc-issue"
              name="issueDate"
              type="date"
              [(ngModel)]="form.issueDate"
              required
            />
          </div>
          <div class="field">
            <label for="doc-expiry">Expiry date</label>
            <input
              id="doc-expiry"
              name="expiryDate"
              type="date"
              [(ngModel)]="form.expiryDate"
              required
            />
          </div>
          <button type="submit" [disabled]="busy()" data-testid="create-document">
            Save document
          </button>
        </div>
      </form>
    }

    <div class="toolbar">
      <div class="field">
        <label for="doc-filter">Type</label>
        <select id="doc-filter" name="type" [(ngModel)]="type" (ngModelChange)="search()">
          <option value="">All types</option>
          <option value="licence">Licence</option>
          <option value="registration">Registration</option>
          <option value="insurance">Insurance</option>
        </select>
      </div>
    </div>

    @if (loading()) {
      <p class="loading">Loading documents...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No documents match this view.</p>
    } @else {
      <table data-testid="documents-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Owner</th>
            <th>Number</th>
            <th>Issue</th>
            <th>Expiry</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.documentType }}</td>
              <td>{{ owner(row) }}</td>
              <td>{{ row.number }}</td>
              <td>{{ row.issueDate }}</td>
              <td>{{ row.expiryDate }}</td>
              <td>
                <span
                  class="badge"
                  [class.ok]="row.status === 'valid'"
                  [class.warn]="row.status === 'expiring'"
                  [class.bad]="row.status === 'expired' || row.status === 'invalid'"
                >
                  {{ row.status }}
                </span>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button type="button" class="ghost" (click)="go(-1)" [disabled]="page() === 1">
          Previous
        </button>
        <span class="muted">Page {{ page() }} · {{ total() }} documents</span>
        <button type="button" class="ghost" (click)="go(1)" [disabled]="page() * 10 >= total()">
          Next
        </button>
      </div>
    }
  `,
})
export class DocumentsPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  protected readonly canCreate = this.auth.can(['platform_admin', 'fleet_manager']);
  protected readonly rows = signal<DocumentRow[]>([]);
  protected readonly drivers = signal<DriverRow[]>([]);
  protected readonly vehicles = signal<VehicleRow[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly creating = signal(false);

  protected type = '';
  protected form = {
    documentType: 'licence',
    driverId: '',
    vehicleId: '',
    number: '',
    issueDate: new Date().toISOString().slice(0, 10),
    expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
  };

  constructor() {
    void this.boot();
  }

  protected owner(row: DocumentRow): string {
    if (row.owner) {
      return row.owner;
    }

    if (row.driverId) {
      const driver = this.drivers().find((d) => d.id === row.driverId);
      return driver ? `${driver.nameEn} · ${driver.code}` : 'Driver';
    }

    const vehicle = this.vehicles().find((v) => v.id === row.vehicleId);
    return vehicle ? vehicle.registration : 'Vehicle';
  }

  protected search(): void {
    this.page.set(1);
    void this.load();
  }

  protected go(step: number): void {
    this.page.set(Math.max(1, this.page() + step));
    void this.load();
  }

  protected async create(): Promise<void> {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await this.api.post('/api/v1/documents', {
        documentType: this.form.documentType,
        driverId: this.form.documentType === 'licence' ? this.form.driverId || null : null,
        vehicleId: this.form.documentType === 'licence' ? null : this.form.vehicleId || null,
        number: this.form.number,
        issueDate: this.form.issueDate,
        expiryDate: this.form.expiryDate,
      });
      this.notice.set('Document saved. The previous active document of that type was superseded.');
      this.creating.set(false);
      this.form.number = '';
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
      const drivers = await this.api.page<DriverRow>('/api/v1/drivers', { pageSize: 100 });
      this.drivers.set(drivers.items);
      if (this.canCreate) {
        const vehicles = await this.api.page<VehicleRow>('/api/v1/vehicles', { pageSize: 100 });
        this.vehicles.set(vehicles.items);
      }
    } catch {
      // The table still works without the owner labels.
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<DocumentRow>('/api/v1/documents', {
        type: this.type,
        page: this.page(),
        pageSize: 10,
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
