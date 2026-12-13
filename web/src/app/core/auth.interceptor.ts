import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();

  const authorised =
    token && request.url.startsWith('/api/')
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(authorised).pipe(
    catchError((error: unknown) => {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      const isAuthCall = request.url.includes('/auth/');
      if (status !== 401 || isAuthCall) {
        return throwError(() => error);
      }

      return from(auth.refreshSession()).pipe(
        switchMap((refreshed) => {
          if (!refreshed) {
            void router.navigate(['/sign-in'], { queryParams: { expired: '1' } });
            return throwError(() => error);
          }

          const retry = request.clone({
            setHeaders: { Authorization: `Bearer ${auth.token() ?? ''}` },
          });
          return next(retry);
        }),
      );
    }),
  );
};
