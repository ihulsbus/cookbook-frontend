import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { adminGuard } from './admin.guard';
import { AuthService } from './auth.service';

describe('adminGuard', () => {
  function run(isAdmin: boolean) {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: signal(isAdmin) } }] });
    return TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  }

  it('lets an admin through', () => {
    expect(run(true)).toBe(true);
  });

  it('sends anyone else home', () => {
    expect(run(false)).toEqual(TestBed.inject(Router).createUrlTree(['/app/home']));
  });
});
