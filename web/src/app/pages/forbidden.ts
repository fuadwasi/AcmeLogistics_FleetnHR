import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { navFor } from '../core/navigation';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <div class="auth">
      <div class="auth-card">
        <p class="eyebrow">403</p>
        <h1>This area is outside your role</h1>
        <p class="muted" data-testid="forbidden-message">
          You are signed in as {{ roleLabel }}, and that role cannot open this screen. Pick one of
          the areas below.
        </p>

        <div class="stack" style="margin-top:18px">
          @for (item of links; track item.path) {
            <a [routerLink]="item.path">{{ item.label }}</a>
          }
        </div>

        <p style="margin-top:18px">
          <button type="button" class="ghost" (click)="signOut()">Sign out</button>
        </p>
      </div>
    </div>
  `,
})
export class ForbiddenPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly links = navFor(this.auth.role());
  protected readonly roleLabel = (this.auth.role() ?? 'unknown').replace('_', ' ');

  protected signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/sign-in']);
  }
}
