import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PartialMatchRouteSnapshot, provideRouter, Router } from '@angular/router';
import { adminGuard } from './admin.guard';
import { AuthService } from './auth.service';

describe('adminGuard', () => {
  function run(isAdmin: boolean) {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: signal(isAdmin) } }] });
    return TestBed.runInInjectionContext(() => adminGuard({}, [], {} as PartialMatchRouteSnapshot));
  }

  it('lets an admin through', () => {
    expect(run(true)).toBe(true);
  });

  it('sends anyone else home', () => {
    expect(run(false)).toEqual(TestBed.inject(Router).createUrlTree(['/app/home']));
  });
});
