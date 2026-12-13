import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Modal } from '../core/modal';
import { TripDetail, dhakaDateTime } from '../core/models';

@Component({
  selector: 'app-trip-details',
  imports: [Modal],
  template: `
    <app-modal [title]="'Trip ' + detail.reference" (closed)="closed.emit()">
      <div data-testid="trip-detail">
        <h3 style="font-size:14px;margin-bottom:8px">Route</h3>
        <table style="margin-bottom:14px">
          <tbody>
            <tr>
              <th>Origin</th>
              <td>{{ detail.origin ?? '?' }}</td>
            </tr>
            <tr>
              <th>Destination</th>
              <td>{{ detail.destination ?? '?' }}</td>
            </tr>
            @if (detail.routeNotes) {
              <tr>
                <th>Notes</th>
                <td>{{ detail.routeNotes }}</td>
              </tr>
            }
          </tbody>
        </table>

        <div class="stats" style="margin-bottom:14px">
          <div class="stat">
            <p class="value" style="font-size:18px">{{ detail.status }}</p>
            <p class="label">Status</p>
          </div>
          <div class="stat">
            <p class="value" style="font-size:14px">{{ dhaka(detail.plannedStartUtc) }}</p>
            <p class="label">Planned start (Dhaka)</p>
          </div>
          <div class="stat">
            <p class="value" style="font-size:14px">{{ dhaka(detail.plannedEndUtc) }}</p>
            <p class="label">Planned end (Dhaka)</p>
          </div>
        </div>

        @if (detail.assignment; as assigned) {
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
                        [class.bad]="document.status !== 'valid' && document.status !== 'expiring'"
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
          <button type="button" class="ghost" (click)="closed.emit()">Close</button>
        </div>
      </div>
    </app-modal>
  `,
})
export class TripDetails {
  @Input({ required: true }) detail!: TripDetail;
  @Output() closed = new EventEmitter<void>();

  protected dhaka(value: string | null | undefined): string {
    return dhakaDateTime(value);
  }
}
