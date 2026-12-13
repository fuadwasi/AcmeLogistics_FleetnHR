import { Component, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Modal } from '../core/modal';
import { DocumentRow, DriverRow, VehicleRow, describeError } from '../core/models';

@Component({
  selector: 'app-documents',
  imports: [FormsModule, Modal],
  template: `
    <header class="page-head">
      <div>
        <p class="eyebrow">Fleet</p>
        <h1>Documents</h1>
        <p class="muted">
          Licences, registrations and insurance with an optional scan or photo attachment.
        </p>
      </div>
      @if (canCreate) {
        <button type="button" (click)="openAdd()" data-testid="new-document">New document</button>
      }
    </header>

    @if (error()) {
      <p class="banner error" data-testid="documents-error">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="banner ok">{{ notice() }}</p>
    }

    @if (formOpen() && canCreate) {
      <app-modal title="New document" (closed)="formOpen.set(false)">
        <form (ngSubmit)="create()" data-testid="document-form">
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
            <div class="field">
              <label for="doc-file">Attachment (optional)</label>
              <input
                id="doc-file"
                name="file"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                (change)="pickFile($event)"
              />
            </div>
          </div>
          <p class="muted" style="font-size:12px">PDF, JPEG, PNG or WebP, up to 5 MB.</p>
          <div class="modal-actions">
            <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
            <button type="submit" [disabled]="busy()" data-testid="save-document">
              Save document
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (viewer(); as file) {
      <app-modal [title]="file.name" (closed)="closeViewer()">
        <div data-testid="file-viewer">
          @if (file.isImage) {
            <img
              [src]="file.url"
              [alt]="file.name"
              style="max-width:100%;border:1px solid var(--line)"
            />
          } @else {
            <iframe
              [src]="file.safeUrl"
              [title]="file.name"
              style="width:100%;height:60vh;border:1px solid var(--line)"
            ></iframe>
          }
          <p class="modal-actions">
            <span class="muted" style="font-size:12px;margin-right:auto">
              If the preview stays empty, use Download.
            </span>
            <a class="muted" [href]="file.url" target="_blank" rel="noopener">Open</a>
            <a class="muted" [href]="file.url" [download]="file.name">Download</a>
          </p>
        </div>
      </app-modal>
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
            <th>Attachment</th>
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
              <td>
                @if (row.hasFile) {
                  <button type="button" class="ghost" (click)="view(row)" data-testid="view-file">
                    View {{ row.fileName }}
                  </button>
                } @else {
                  <span class="muted">—</span>
                }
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
  private readonly sanitizer = inject(DomSanitizer);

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
  protected readonly formOpen = signal(false);
  protected readonly viewer = signal<{
    url: string;
    safeUrl: SafeResourceUrl;
    type: string;
    name: string;
    isImage: boolean;
  } | null>(null);

  protected type = '';
  protected file: File | null = null;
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

  protected openAdd(): void {
    this.form = {
      documentType: 'licence',
      driverId: '',
      vehicleId: '',
      number: '',
      issueDate: new Date().toISOString().slice(0, 10),
      expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    };
    this.file = null;
    this.error.set('');
    this.formOpen.set(true);
  }

  protected pickFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.file = input.files && input.files.length > 0 ? input.files[0] : null;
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
      const ownerId =
        this.form.documentType === 'licence' ? this.form.driverId : this.form.vehicleId;
      if (this.file) {
        const body = new FormData();
        body.set('documentType', this.form.documentType);
        body.set('driverId', this.form.documentType === 'licence' ? this.form.driverId : '');
        body.set('vehicleId', this.form.documentType === 'licence' ? '' : this.form.vehicleId);
        body.set('number', this.form.number);
        body.set('issueDate', this.form.issueDate);
        body.set('expiryDate', this.form.expiryDate);
        body.set('file', this.file, this.file.name);
        if (!ownerId) {
          throw {
            status: 422,
            error: { errors: { owner: ['Select the driver or vehicle first.'] } },
          };
        }
        await this.api.postForm('/api/v1/documents/upload', body);
      } else {
        await this.api.post('/api/v1/documents', {
          documentType: this.form.documentType,
          driverId: this.form.documentType === 'licence' ? this.form.driverId || null : null,
          vehicleId: this.form.documentType === 'licence' ? null : this.form.vehicleId || null,
          number: this.form.number,
          issueDate: this.form.issueDate,
          expiryDate: this.form.expiryDate,
        });
      }

      this.notice.set('Document saved. The previous active document of that type was superseded.');
      this.formOpen.set(false);
      this.file = null;
      await this.load();
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async view(row: DocumentRow): Promise<void> {
    this.error.set('');
    try {
      const blob = await this.api.getBlob(`/api/v1/documents/${row.id}/file`);
      this.closeViewer();
      const objectUrl = URL.createObjectURL(blob);
      const type = row.contentType ?? blob.type;
      this.viewer.set({
        url: objectUrl,
        safeUrl: this.sanitizer.bypassSecurityTrustResourceUrl(objectUrl),
        type,
        name: row.fileName ?? 'document',
        isImage: type.startsWith('image/'),
      });
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  protected closeViewer(): void {
    const current = this.viewer();
    if (current) {
      URL.revokeObjectURL(current.url);
      this.viewer.set(null);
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
      // Owner labels are a convenience; the list still renders without them.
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
