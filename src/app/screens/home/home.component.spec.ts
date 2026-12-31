import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { BffService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  function open(...covers: string[]): HTMLElement {
    const data = covers.map((cover_image_url, i) => ({ id: `r${i}`, name: `Recipe ${i}`, tags: [], cover_image_url, allergens: { contains: [], unknown: [] } }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal(null), memberships: signal('') } },
        { provide: MessageService, useValue: {} },
        { provide: BffService, useValue: { browseRecipeCards: () => of({ data }) } },
      ],
    });
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function featured(...covers: string[]): string[] {
    return [...open(...covers).querySelectorAll('a[aria-label]')].map(link => link.getAttribute('href') ?? '');
  }

  it('offers to add a recipe when there are none', () => {
    const page = open();
    expect(page.textContent).toContain('No recipes yet. Add your first one.');
    expect(page.querySelector('app-recipe-grid button')?.textContent).toContain('New recipe');
  });

  it('shows the newest recipe that has a photo at the top', () => {
    expect(featured('', 'soup.jpg', 'cake.jpg')).toEqual(['/app/recipes/r1']);
  });

  it('shows no recipe at the top without photos', () => {
    expect(featured('', '')).toEqual([]);
  });
});
