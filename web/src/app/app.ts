import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { navFor } from './core/navigation';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly nav = computed(() => navFor(this.auth.role()));
  protected readonly roleLabel = computed(() =>
    (this.auth.role() ?? 'signed out').replace(/_/g, ' '),
  );

  protected signOut(): void {
    this.auth.logout();
  }
}
