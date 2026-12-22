import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { map, take } from 'rxjs';

/** Sends visitors who are not logged in to the splash screen. */
export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(OidcSecurityService).isAuthenticated$.pipe(
    take(1),
    map(({ isAuthenticated }) => isAuthenticated || router.createUrlTree(['/'])),
  );
};
