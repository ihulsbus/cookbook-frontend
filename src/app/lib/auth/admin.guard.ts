import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Sends everyone but admins to the home page. The backend checks this too.
 * It decides whether a route matches at all, so that others do not download the code behind it.
 */
export const adminGuard: CanMatchFn = () => inject(AuthService).isAdmin() || inject(Router).createUrlTree(['/app/home']);
