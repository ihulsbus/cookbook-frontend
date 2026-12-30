import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../lib/auth/auth.service';
import { TabBarComponent } from './tab-bar.component';

describe('TabBarComponent', () => {
  async function openRecipe(isAdmin: boolean): Promise<HTMLAnchorElement[]> {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: TabBarComponent }]), { provide: AuthService, useValue: { isAdmin: signal(isAdmin) } }],
    });
    const fixture = TestBed.createComponent(TabBarComponent);
    await TestBed.inject(Router).navigateByUrl('/app/recipes/r1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')];
  }

  it('links to the main sections and marks the current one', async () => {
    const links = await openRecipe(false);
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/app/home', '/app/recipes', '/app/ingredients']);
    expect(links.filter(link => link.getAttribute('aria-current') === 'page').map(link => link.textContent.trim())).toEqual(['Recipes']);
  });

  it('also links to the admin area for admins', async () => {
    expect((await openRecipe(true)).map(link => link.getAttribute('href'))).toEqual(['/app/home', '/app/recipes', '/app/ingredients', '/app/admin']);
  });
});
