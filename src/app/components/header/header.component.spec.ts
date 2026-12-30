import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../lib/auth/auth.service';
import { ProfileComponent } from '../../screens/profile/profile.component';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  it('navigates with real links, so that they work with a keyboard, and marks the current page', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: ProfileComponent }]),
        { provide: AuthService, useValue: { user: signal(null), isAdmin: signal(false) } },
      ],
    });
    const fixture = TestBed.createComponent(HeaderComponent);
    await TestBed.inject(Router).navigateByUrl('/app/recipes/r1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav a')];
    expect(links.map(link => link.getAttribute('href'))).toContain('/app/ingredients');
    expect(links.filter(link => link.getAttribute('aria-current') === 'page').map(link => link.textContent)).toEqual(['Recipes']);
  });

  it.each([[true], [false]])('links to the admin area for admins only (admin: %s)', admin => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { user: signal(null), isAdmin: signal(admin) } }],
    });
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('nav a[href="/app/admin"]') !== null).toBe(admin);
  });
});
