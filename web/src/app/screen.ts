import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-screen',
  imports: [RouterLink],
  template: `
    <section class="screen" [attr.data-screen]="title">
      <header class="screen-head">
        <div>
          <p class="eyebrow">{{ requirement }} · {{ role }}</p>
          <h1 data-testid="page-title">{{ title }}</h1>
        </div>
        <a routerLink="/dashboard" class="ghost" data-testid="back-dashboard">Dashboard</a>
      </header>

      @switch (title) {
        @case ('Sign in') {
          <div class="split">
            <div class="card">
              <label for="email">Email</label>
              <input id="email" type="email" placeholder="fleet.manager@acme.example" />
              <label for="password">Password</label>
              <input id="password" type="password" placeholder="••••••••" />
              <button type="button" data-testid="sign-in-button">Sign in</button>
              <p class="note">
                Lockout after five failures. Deactivated accounts see a reason. Tokens stay in
                memory.
              </p>
            </div>
            <div class="card muted">
              <h2>Role home</h2>
              <p>Company administrator → Users</p>
              <p>Fleet manager → Dispatch</p>
              <p>HR officer → Rules</p>
              <p>Platform administrator → Dashboard</p>
              <p>Driver → mobile API</p>
            </div>
          </div>
        }
        @case ('Users') {
          <div class="toolbar">
            <input placeholder="Search name or email" />
            <button type="button">Create user</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Farhana Akter</td>
                <td>farhana@acme.example</td>
                <td>Company admin</td>
                <td>Active</td>
                <td>Edit · Deactivate</td>
              </tr>
              <tr>
                <td>Rahim Uddin</td>
                <td>rahim@acme.example</td>
                <td>Fleet manager</td>
                <td>Active</td>
                <td>Edit · Deactivate</td>
              </tr>
              <tr>
                <td>Nusrat Jahan</td>
                <td>nusrat@acme.example</td>
                <td>HR officer</td>
                <td>Inactive</td>
                <td>Edit · Reactivate</td>
              </tr>
            </tbody>
          </table>
          <div class="refusal">Self-deactivation: 409 SELF_DEACTIVATION_FORBIDDEN</div>
          <div class="refusal">Last company administrator: 409 LAST_COMPANY_ADMIN</div>
        }
        @case ('Vehicles') {
          <div class="toolbar">
            <input placeholder="Search registration" /><button type="button">Add vehicle</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Registration</th>
                <th>Make / model</th>
                <th>Registration</th>
                <th>Insurance</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>DHAKA-TRUCK-17</td>
                <td>Volvo FH</td>
                <td>Valid · 2027-03-31</td>
                <td class="warn">Expiring · 2026-12-20</td>
              </tr>
              <tr>
                <td>DHAKA-TRUCK-31</td>
                <td>MAN TGX</td>
                <td class="bad">Expired · 2026-12-10</td>
                <td>Valid · 2027-02-28</td>
              </tr>
            </tbody>
          </table>
        }
        @case ('Drivers') {
          <div class="toolbar">
            <input placeholder="Search Bangla or English name" /><button type="button">
              Add driver
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Name (English)</th>
                <th>Name (Bangla)</th>
                <th>Licence</th>
                <th>Language</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Karim Ahmed</td>
                <td>করিম আহমেদ</td>
                <td class="warn">Expiring · 2027-01-05</td>
                <td>bn</td>
              </tr>
              <tr>
                <td>Peter Gomes</td>
                <td>পিটার গোমেজ</td>
                <td>Valid · 2028-02-28</td>
                <td>en</td>
              </tr>
            </tbody>
          </table>
        }
        @case ('Documents') {
          <div class="split">
            <div class="card">
              <div class="field">
                <label for="doc-type">Type</label>
                <input id="doc-type" value="Insurance" />
              </div>
              <div class="field">
                <label for="doc-owner">Owner</label>
                <input id="doc-owner" value="DHAKA-TRUCK-17" />
              </div>
              <div class="field">
                <label for="doc-number">Number</label>
                <input id="doc-number" value="POL-2026-0091" />
              </div>
              <div class="field">
                <label for="doc-issued">Issue date</label>
                <input id="doc-issued" value="2026-12-01" />
              </div>
              <div class="field">
                <label for="doc-expiry">Expiry date</label>
                <input id="doc-expiry" value="2027-11-30" />
              </div>
              <button type="button">Save document</button>
            </div>
            <div class="card">
              <h2>422 field map</h2>
              <p class="refusal">expiryDate must be after the issue date. No row written.</p>
              <p>Active and superseded documents appear here.</p>
            </div>
          </div>
        }
        @case ('Dispatch') {
          <div class="split">
            <div class="card">
              <div class="field">
                <label for="dispatch-trip">Trip</label>
                <input id="dispatch-trip" value="TRIP-2026-1213-04" />
              </div>
              <div class="field">
                <label for="dispatch-driver">Driver</label>
                <input id="dispatch-driver" value="Karim Ahmed" />
              </div>
              <div class="field">
                <label for="dispatch-vehicle">Vehicle</label>
                <input id="dispatch-vehicle" value="DHAKA-TRUCK-17" />
              </div>
              <div class="field">
                <label for="dispatch-start">Planned start (Dhaka)</label>
                <input id="dispatch-start" value="2026-12-13 19:00" />
              </div>
              <button type="button">Create assignment</button>
            </div>
            <div class="card ok">
              <h2>Eligibility snapshot</h2>
              <p>Licence valid · 2027-01-05</p>
              <p>Registration valid · 2027-03-31</p>
              <p>Insurance expiring · 2026-12-20</p>
            </div>
          </div>
          <div class="refusal">
            409 DOCUMENT_EXPIRED — Insurance expired 2026-12-10 in Dhaka. No assignment row.
          </div>
        }
        @case ('Rules') {
          <div class="split">
            <div class="card">
              <div class="field">
                <label for="rule-template">Template code</label>
                <input id="rule-template" value="INSURANCE_WARNING" />
              </div>
              <div class="field">
                <label for="rule-direction">Direction</label>
                <input id="rule-direction" value="Before" />
              </div>
              <div class="field">
                <label for="rule-offset">Offset</label>
                <input id="rule-offset" value="14 days" />
              </div>
              <div class="field">
                <label for="rule-cooldown">Cool-down</label>
                <input id="rule-cooldown" value="30 days" />
              </div>
              <button type="button">Validate</button>
              <button type="button">Publish</button>
            </div>
            <div class="card">
              <h2>Templates</h2>
              <p>English: approved</p>
              <p class="refusal">Bangla: missing — publish refused</p>
              <p>Version history: v1 published; v2 draft.</p>
            </div>
          </div>
        }
        @case ('Dry run') {
          <div class="toolbar">
            <input value="Insurance expiry · 14 days before" /><button type="button">
              Run dry run
            </button>
          </div>
          <div class="counts">
            <div class="count ok">Would send 12</div>
            <div class="count warn">Suppressed 3</div>
            <div class="count">Skipped 2</div>
          </div>
          <p class="note">
            Nothing sent. No letter, outbox, suppression or attempt row was written.
          </p>
        }
        @case ('Letters') {
          <div class="split">
            <div class="card">
              <h2>Letter list</h2>
              <p>Karim · bn · sent</p>
              <p>Jamal · bn · dead letter</p>
              <p>Peter · en · queued</p>
            </div>
            <div class="card">
              <h2>Rendered body</h2>
              <p>প্রিয় করিম আহমেদ,</p>
              <p>আপনার বীমা পলিসি POL-2026-0091 আগামী ২০ ডিসেম্বর ২০২৬ তারিখে শেষ হবে।</p>
              <p class="refusal">Last error: SMTP timeout. Resend available.</p>
            </div>
          </div>
        }
        @case ('Dashboard') {
          <div class="counts">
            <div class="count warn">Expiring documents 7</div>
            <div class="count">Pending letters 4</div>
            <div class="count bad">Dead letters 1</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Expiring document</th>
                <th>Owner</th>
                <th>Expiry</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Insurance</td>
                <td>DHAKA-TRUCK-17</td>
                <td>2026-12-20</td>
              </tr>
              <tr>
                <td>Licence</td>
                <td>Karim Ahmed</td>
                <td>2027-01-05</td>
              </tr>
            </tbody>
          </table>
        }
      }
    </section>
  `,
  styles: [
    `
      .screen {
        padding: 22px;
      }
      .screen-head {
        display: flex;
        justify-content: space-between;
        align-items: start;
        gap: 16px;
        margin-bottom: 18px;
      }
      .eyebrow {
        margin: 0 0 4px;
        color: #52606d;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      h1 {
        margin: 0;
        font-size: 24px;
      }
      h2 {
        margin: 0 0 8px;
        font-size: 15px;
      }
      .split {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 14px;
      }
      .card {
        border: 1px solid #cbd2d9;
        background: #fff;
        padding: 14px;
      }
      .card.muted {
        background: #f5f7fa;
      }
      .card.ok {
        background: #e8f5e9;
        border-color: #14532d;
      }
      label {
        display: block;
        margin: 8px 0 4px;
        color: #52606d;
        font-size: 12px;
      }
      input {
        width: 100%;
        box-sizing: border-box;
        padding: 8px;
        border: 1px solid #9aa5b1;
        background: #fff;
      }
      button {
        margin-top: 10px;
        margin-right: 6px;
        padding: 8px 12px;
        border: 1px solid #14532d;
        background: #14532d;
        color: #fff;
        cursor: pointer;
      }
      .ghost {
        color: #14532d;
        text-decoration: none;
        border: 1px solid #14532d;
        padding: 6px 10px;
      }
      .toolbar {
        display: flex;
        gap: 10px;
        margin-bottom: 14px;
      }
      .toolbar input {
        max-width: 320px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        background: #fff;
      }
      th,
      td {
        border: 1px solid #e4e7eb;
        padding: 8px;
        text-align: left;
        font-size: 13px;
      }
      th {
        background: #e4e7eb;
      }
      .warn {
        color: #92400e;
        background: #fef3c7;
      }
      .bad {
        color: #9b1c1c;
        background: #fde8e8;
      }
      .refusal {
        margin-top: 10px;
        padding: 10px;
        border: 1px solid #9b1c1c;
        background: #fde8e8;
        color: #9b1c1c;
      }
      .note {
        color: #52606d;
        font-size: 13px;
      }
      .counts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
        margin-bottom: 14px;
      }
      .count {
        border: 1px solid #cbd2d9;
        background: #fff;
        padding: 14px;
        font-weight: 600;
      }
      .count.ok {
        border-color: #14532d;
        background: #e8f5e9;
      }
      .count.warn {
        border-color: #92400e;
        background: #fef3c7;
      }
      .count.bad {
        border-color: #9b1c1c;
        background: #fde8e8;
      }
      .field {
        display: block;
      }
    `,
  ],
})
export class Screen {
  private readonly route = inject(ActivatedRoute);
  protected readonly title = this.route.snapshot.data['title'] as string;
  protected readonly requirement = this.route.snapshot.data['requirement'] as string;
  protected readonly role = this.route.snapshot.data['role'] as string;
}
