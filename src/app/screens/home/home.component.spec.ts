import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { BffService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  function featured(...covers: string[]): string[] {
    const data = covers.map((cover_image_url, i) => ({ id: `r${i}`, name: `Recipe ${i}`, tags: [], cover_image_url }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal(null), memberships: signal('') } },
        { provide: BffService, useValue: { browseRecipeCards: () => of({ data }) } },
      ],
    });
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    fixture.detectChanges();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('a[aria-label]')].map(link => link.getAttribute('href') ?? '');
  }

  it('shows the newest recipe that has a photo at the top', () => {
    expect(featured('', 'soup.jpg', 'cake.jpg')).toEqual(['/app/recipes/r1']);
  });

  it('shows no recipe at the top without photos', () => {
    expect(featured('', '')).toEqual([]);
  });
});
