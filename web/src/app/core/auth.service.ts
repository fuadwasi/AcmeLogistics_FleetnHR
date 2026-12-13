import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Role, SessionUser } from './models';

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user?: SessionUser;
}

const STORAGE_KEY = 'acme.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly userSignal = signal<SessionUser | null>(null);
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private refreshing: Promise<boolean> | null = null;

  readonly user = this.userSignal.asReadonly();
  readonly role = computed<Role | null>(() => this.userSignal()?.role ?? null);
  readonly signedIn = computed(() => this.userSignal() !== null);

  constructor() {
    this.restore();
  }

  isAuthenticated(): boolean {
    return this.accessToken !== null && this.userSignal() !== null;
  }

  can(roles: Role[]): boolean {
    const role = this.role();
    return role !== null && roles.includes(role);
  }

  token(): string | null {
    return this.accessToken;
  }

  async login(tenantCode: string, email: string, password: string): Promise<SessionUser> {
    const response = await new Promise<TokenResponse>((resolve, reject) => {
      this.http
        .post<TokenResponse>('/api/v1/auth/login', { tenantCode, email, password })
        .subscribe({
          next: resolve,
          error: reject,
        });
    });

    if (!response.user) {
      throw new Error('The sign-in response did not include the user.');
    }

    this.apply(response, response.user);
    return response.user;
  }

  async refreshSession(): Promise<boolean> {
    if (!this.refreshToken) {
      return false;
    }

    if (this.refreshing) {
      return this.refreshing;
    }

    this.refreshing = this.performRefresh();
    try {
      return await this.refreshing;
    } finally {
      this.refreshing = null;
    }
  }

  logout(): void {
    const token = this.refreshToken;
    this.clear();
    if (token) {
      void fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: token }),
      }).catch(() => undefined);
    }
    void this.router.navigate(['/sign-in']);
  }

  clear(): void {
    this.accessToken = null;
    this.refreshToken = null;
    this.userSignal.set(null);
    sessionStorage.removeItem(STORAGE_KEY);
  }

  private async performRefresh(): Promise<boolean> {
    try {
      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });

      if (!response.ok) {
        this.clear();
        return false;
      }

      const tokens = (await response.json()) as TokenResponse;
      const user = this.userSignal();
      if (!user) {
        this.clear();
        return false;
      }

      this.apply(tokens, user);
      return true;
    } catch {
      this.clear();
      return false;
    }
  }

  private apply(tokens: TokenResponse, user: SessionUser): void {
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    this.userSignal.set(user);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ tokens, user }));
  }

  private restore(): void {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }

    try {
      const stored = JSON.parse(raw) as { tokens: TokenResponse; user: SessionUser };
      if (stored.tokens?.accessToken && stored.user) {
        this.accessToken = stored.tokens.accessToken;
        this.refreshToken = stored.tokens.refreshToken;
        this.userSignal.set(stored.user);
      }
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }
}
