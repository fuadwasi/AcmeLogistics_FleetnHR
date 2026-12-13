import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { VehicleRow, describeError } from '../core/models';

@Component({
  selector: 'app-vehicles',
  imports: [FormsModule],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet</p>
        <h1>Vehicles</h1>
        <p class="muted">
          Vehicles in your company. Only a fleet manager can create or change one.
        </p>
      </div>
      <button type="button" (click)="creating.set(!creating())">
        {{ creating() ? 'Cancel' : 'New vehicle' }}
      </button>
    </header>

    @if (error()) {
      <p class="banner error" data-testid="vehicles-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (creating()) {
      <form class="card" style="margin-bottom:14px" (ngSubmit)="create()">
        <div class="form-grid">
          <div class="field">
            <label for="reg">Registration</label>
            <input id="reg" name="registration" [(ngModel)]="form.registration" required />
          </div>
          <div class="field">
            <label for="make">Make</label>
            <input id="make" name="make" [(ngModel)]="form.make" required />
          </div>
          <div class="field">
            <label for="model">Model</label>
            <input id="model" name="model" [(ngModel)]="form.model" required />
          </div>
          <div class="field">
            <label for="year">Year</label>
            <input id="year" name="year" type="number" [(ngModel)]="form.year" required />
          </div>
          <button type="submit" [disabled]="busy()" data-testid="create-vehicle">
            Create vehicle
          </button>
        </div>
      </form>
    }

    <div class="toolbar">
      <div class="field">
        <label for="vehicle-search">Search</label>
        <input
          id="vehicle-search"
          name="q"
          [(ngModel)]="query"
          placeholder="Registration, make or model"
        />
      </div>
      <button type="button" class="ghost" (click)="search()">Search</button>
    </div>

    @if (loading()) {
      <p class="loading">Loading vehicles...</p>
    } @else if (rows().length === 0) {
      <p class="empty">No vehicles match this view.</p>
    } @else {
      <table data-testid="vehicles-table">
        <thead>
          <tr>
            <th>Registration</th>
            <th>Make</th>
            <th>Model</th>
            <th class="number">Year</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.registration }}</td>
              <td>{{ row.make }}</td>
              <td>{{ row.model }}</td>
              <td class="number">{{ row.year }}</td>
              <td>
                <span class="badge" [class.ok]="row.isActive" [class.bad]="!row.isActive">
                  {{ row.isActive ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td>
                <button type="button" class="ghost" (click)="toggle(row)" [disabled]="busy()">
                  {{ row.isActive ? 'Deactivate' : 'Reactivate' }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button type="button" class="ghost" (click)="go(-1)" [disabled]="page() === 1">
          Previous
        </button>
        <span class="muted">Page {{ page() }} · {{ total() }} vehicles</span>
        <button type="button" class="ghost" (click)="go(1)" [disabled]="page() * 10 >= total()">
          Next
        </button>
      </div>
    }
  `,
})
export class VehiclesPage {
  private readonly api = inject(ApiService);

  protected readonly rows = signal<VehicleRow[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly creating = signal(false);

  protected query = '';
  protected form = { registration: '', make: '', model: '', year: new Date().getFullYear() };

  constructor() {
    void this.load();
  }

  protected search(): void {
    this.page.set(1);
    void this.load();
  }

  protected go(step: number): void {
    this.page.set(Math.max(1, this.page() + step));
    void this.load();
  }

  protected async toggle(row: VehicleRow): Promise<void> {
    await this.act(async () => {
      await this.api.put(`/api/v1/vehicles/${row.id}`, {
        registration: row.registration,
        make: row.make,
        model: row.model,
        year: row.year,
        isActive: !row.isActive,
      });
      this.notice.set(`${row.registration} ${row.isActive ? 'deactivated' : 'reactivated'}.`);
      await this.load();
    });
  }

  protected async create(): Promise<void> {
    await this.act(async () => {
      await this.api.post('/api/v1/vehicles', {
        registration: this.form.registration,
        make: this.form.make,
        model: this.form.model,
        year: Number(this.form.year),
      });
      this.notice.set(`${this.form.registration} created.`);
      this.creating.set(false);
      this.form = { registration: '', make: '', model: '', year: new Date().getFullYear() };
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

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.api.page<VehicleRow>('/api/v1/vehicles', {
        q: this.query,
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
