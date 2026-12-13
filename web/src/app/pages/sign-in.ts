import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { describeError } from '../core/models';

@Component({
  selector: 'app-sign-in',
  imports: [FormsModule],
  template: `
    <div class="auth">
      <div class="auth-card">
        <h1>Acme Logistics</h1>
        <p class="muted">Fleet and HR letters console</p>

        @if (expired) {
          <p class="banner error">Your session expired. Sign in again.</p>
        }
        @if (error()) {
          <p class="banner error" data-testid="sign-in-error">{{ error() }}</p>
        }

        <form (ngSubmit)="submit()" data-testid="sign-in-form">
          <div class="field">
            <label for="tenantCode">Company code</label>
            <input
              id="tenantCode"
              name="tenantCode"
              [(ngModel)]="tenantCode"
              autocomplete="organization"
              required
            />
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              [(ngModel)]="email"
              autocomplete="username"
              required
            />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              [(ngModel)]="password"
              autocomplete="current-password"
              required
            />
          </div>
          <button type="submit" [disabled]="busy()" data-testid="sign-in-submit">
            {{ busy() ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>

        <p class="muted" style="margin-top:14px;font-size:12px">
          Accounts are issued by your company administrator. Drivers use the mobile application
          instead of this console.
        </p>
      </div>
    </div>
  `,
})
export class SignInPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected tenantCode = 'ACME';
  protected email = '';
  protected password = '';
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly expired = this.route.snapshot.queryParamMap.get('expired') === '1';

  protected async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }

    this.error.set('');
    this.busy.set(true);
    try {
      const user = await this.auth.login(this.tenantCode.trim(), this.email.trim(), this.password);
      this.password = '';
      if (user.role === 'driver') {
        await this.router.navigate(['/no-access']);
        return;
      }

      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(
        returnUrl && returnUrl.startsWith('/') ? returnUrl : '/dashboard',
      );
    } catch (error) {
      const status = (error as { status?: number }).status;
      this.error.set(
        status === 423
          ? 'The account is locked after repeated failures. Try again in 15 minutes.'
          : status === 401
            ? 'Email or password is incorrect.'
            : describeError(error),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
