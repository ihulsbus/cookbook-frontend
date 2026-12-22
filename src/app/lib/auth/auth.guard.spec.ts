import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { Observable, of } from 'rxjs';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  function run(isAuthenticated: boolean) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: OidcSecurityService, useValue: { isAuthenticated$: of({ isAuthenticated }) } }],
    });
    const outcome = TestBed.runInInjectionContext(() => authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
    let result: unknown;
    (outcome as Observable<unknown>).subscribe(value => (result = value));
    return result;
  }

  it('lets a logged-in user through', () => {
    expect(run(true)).toBe(true);
  });

  it('sends anyone else to the splash screen', () => {
    const result = run(false);
    expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/']));
  });
});
