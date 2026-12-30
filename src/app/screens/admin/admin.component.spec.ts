import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { MessageService } from 'primeng/api';
import { NEVER, of } from 'rxjs';
import { routes } from '../../app.routes';
import { BffService, IngredientService, UnitService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { externalLinks } from './admin-menu.component';

describe('the admin area', () => {
  async function open(url: string, isAdmin: boolean) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes[2].children!.map(route => (route.path === 'home' ? { path: 'app/home', children: [] } : { ...route, path: `app/${route.path}` }))),
        { provide: AuthService, useValue: { isAdmin: signal(isAdmin), user: signal(null) } },
        { provide: OidcSecurityService, useValue: { isAuthenticated$: of({ isAuthenticated: true }) } },
        { provide: BffService, useValue: { getAdminProblems: () => NEVER } },
        { provide: UnitService, useValue: { getAllUnits: () => NEVER } },
        { provide: IngredientService, useValue: { getAllIngredient: () => NEVER } },
        MessageService,
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    return { url: TestBed.inject(Router).url, element: harness.fixture.nativeElement as HTMLElement };
  }

  it.each([
    ['/app/admin/units', 'Units'],
    ['/app/admin/ingredients?missing=true', 'Ingredients'],
  ])('shows %s inside the admin area and marks it in the menu', async (url, name) => {
    const { element } = await open(url, true);
    expect(element.querySelector('h1')?.textContent).toBe(name);
    expect([...element.querySelectorAll('nav [aria-current=page]')].map(link => link.textContent)).toEqual([name]);
  });

  it('sends others home', async () => {
    expect((await open('/app/admin', false)).url).toBe('/app/home');
  });
});

describe('externalLinks', () => {
  it('leaves out what has no address', () => {
    expect(externalLinks({ users: 'https://auth', monitoring: '' })).toEqual([{ label: 'Users and groups', address: 'https://auth' }]);
  });
});
