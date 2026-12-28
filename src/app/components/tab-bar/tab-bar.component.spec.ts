import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TabBarComponent } from './tab-bar.component';

describe('TabBarComponent', () => {
  it('links to the main sections and marks the current one', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: TabBarComponent }])] });
    const fixture = TestBed.createComponent(TabBarComponent);
    await TestBed.inject(Router).navigateByUrl('/app/recipes/r1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')];
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/app/home', '/app/recipes', '/app/ingredients']);
    expect(links.filter(link => link.getAttribute('aria-current') === 'page').map(link => link.textContent.trim())).toEqual(['Recipes']);
  });
});
