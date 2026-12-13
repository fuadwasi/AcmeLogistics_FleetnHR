import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-no-access',
  template: `
    <div class="auth">
      <div class="auth-card">
        <p class="eyebrow">{{ auth.role()?.replace('_', ' ') }}</p>
        <h1>Drivers use the mobile application</h1>
        <p class="muted">
          This console is for company, fleet and HR staff. Signed in as
          {{ auth.user()?.name }}. Your trips and letters are available through the mobile API, not
          this web console.
        </p>
        <p style="margin-top:18px">
          <button type="button" (click)="signOut()">Sign out</button>
        </p>
      </div>
    </div>
  `,
})
export class NoAccessPage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/sign-in']);
  }
}
