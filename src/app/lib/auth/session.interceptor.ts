import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { tap } from 'rxjs';
import { environment as env } from '../../../environments/environment';

const LAST_LOGIN_KEY = 'last-automatic-login';
const MIN_LOGIN_INTERVAL_MS = 60_000;

/**
 * Sends the user to the login page when the backend no longer accepts their session.
 *
 * Authentik often logs in again without asking anything. If the backend keeps
 * answering 401 that would never end, so this happens at most once a minute.
 */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  // The login library makes HTTP calls itself while it starts, so it can only be looked up when needed.
  const injector = inject(Injector);
  return next(request).pipe(
    tap({
      error: error => {
        if (error instanceof HttpErrorResponse && error.status === 401 && request.url.startsWith(`${env.backend}/`) && mayLogIn()) {
          injector.get(OidcSecurityService).authorize();
        }
      },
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
