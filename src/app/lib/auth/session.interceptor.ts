import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { catchError, of, switchMap, tap, throwError } from 'rxjs';
import { environment as env } from '../../../environments/environment';

/** For requests that the user did not ask for: opening the login page would lose what they are typing. */
export const IN_BACKGROUND = new HttpContextToken(() => false);

const LAST_LOGIN_KEY = 'last-automatic-login';
const MIN_LOGIN_INTERVAL_MS = 60_000;

/**
 * Renews the session when the backend no longer accepts it, for example because the
 * device was asleep, and sends the user to the login page when that does not help.
 *
 * Authentik often logs in again without asking anything. If the backend keeps
 * answering 401 that would never end, so this happens at most once a minute.
 */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  // The login library makes HTTP calls itself while it starts, so it can only be looked up when needed.
  const injector = inject(Injector);
  const isRefused = (error: unknown) => error instanceof HttpErrorResponse && error.status === 401 && request.url.startsWith(`${env.backend}/`);
  return next(request).pipe(
    catchError(error => {
      if (!isRefused(error)) {
        return throwError(() => error);
      }
      const oidc = injector.get(OidcSecurityService);
      return oidc.forceRefreshSession().pipe(
        catchError(() => of(null)),
        // The next interceptor adds the new token.
        switchMap(login => (login?.isAuthenticated ? next(request) : throwError(() => error))),
        tap({
          error: stillRefused => {
            if (isRefused(stillRefused) && !request.context.get(IN_BACKGROUND) && mayLogIn()) {
              oidc.authorize();
            }
          },
        }),
      );
    }),
  );
};

function mayLogIn(): boolean {
  if (Date.now() - Number(sessionStorage.getItem(LAST_LOGIN_KEY)) < MIN_LOGIN_INTERVAL_MS) {
    return false;
  }
  sessionStorage.setItem(LAST_LOGIN_KEY, String(Date.now()));
  return true;
}
