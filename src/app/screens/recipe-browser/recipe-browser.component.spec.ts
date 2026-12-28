import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { BffService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { RecipeBrowserComponent } from './recipe-browser.component';

describe('RecipeBrowserComponent', () => {
  const browseRecipeCards = vi.fn();
  const memberships = signal('');

  async function open(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'app/recipes', component: RecipeBrowserComponent }], withComponentInputBinding()),
        { provide: BffService, useValue: { browseRecipeCards } },
        { provide: AuthService, useValue: { memberships } },
      ],
    });
    TestBed.overrideComponent(RecipeBrowserComponent, { set: { template: '', imports: [] } });
    const harness = await RouterTestingHarness.create();
    return { harness, component: await harness.navigateByUrl(url, RecipeBrowserComponent) };
  }

  beforeEach(() => browseRecipeCards.mockReset().mockReturnValue(of({ data: [], warnings: [] })));

  it('takes the filter and page from the URL', async () => {
    await open('/app/recipes?q=soup&category=c1&tag=t1&page=3');
    expect(browseRecipeCards).toHaveBeenCalledExactlyOnceWith(3, 24, 'all', 'soup', 'c1', 't1');
  });

  it.each(['', '?page=x', '?page=-2'])('starts at the first page for "%s"', async query => {
    await open(`/app/recipes${query}`);
    expect(browseRecipeCards).toHaveBeenCalledExactlyOnceWith(1, 24, 'all', undefined, undefined, undefined);
  });

  it('loads the recipes again after joining a household', async () => {
    await open('/app/recipes');
    memberships.set('h1');
    TestBed.tick();
    expect(browseRecipeCards).toHaveBeenCalledTimes(2);
  });

  it('returns to the first page when the filter changes', async () => {
    const { component, harness } = await open('/app/recipes?q=soup&page=3');

    component['applyFilter']({ q: '', tag: 't1' });
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/app/recipes?tag=t1');
  });

  it('keeps the filter, but not the page, when the scope changes', async () => {
    const { component, harness } = await open('/app/recipes?q=soup&page=3');

    component['applyScope']('shared');
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/app/recipes?q=soup&scope=shared');
    TestBed.tick();
    expect(browseRecipeCards).toHaveBeenLastCalledWith(1, 24, 'shared', 'soup', undefined, undefined);

    component['applyFilter']({ q: 'stew' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/app/recipes?q=stew&scope=shared');

    component['applyScope']('all');
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/app/recipes?q=stew');
  });

  it('shows everything for an unknown scope', async () => {
    await open('/app/recipes?scope=x');
    expect(browseRecipeCards).toHaveBeenCalledExactlyOnceWith(1, 24, 'all', undefined, undefined, undefined);
  });

  it('keeps the filter when the page changes', async () => {
    const { component, harness } = await open('/app/recipes?q=soup');

    component['goToPage']({ page: 1 });
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/app/recipes?q=soup&page=2');
  });

  it('can load again after an error', async () => {
    browseRecipeCards.mockReturnValueOnce(throwError(() => new Error('down')));
    const { component, harness } = await open('/app/recipes');
    expect(component['result']().error).toBe('The recipes could not be loaded.');

    await harness.navigateByUrl('/app/recipes?page=2');
    expect(component['result']().page).toBeDefined();
  });

  it('keeps the recipes while searching, and says how many were found', async () => {
    const { component, harness } = await open('/app/recipes');
    const soup = { data: [{ id: 'r1' }], pagination: { total: 1 }, warnings: [] };
    const response = new Subject<typeof soup>();
    browseRecipeCards.mockReturnValue(response);

    component['applyFilter']({ q: 'soup' });
    await harness.fixture.whenStable();
    TestBed.tick();
    expect(component['result']()).toEqual({ page: { data: [], warnings: [] }, loading: true });
    expect(component['found']()).toBe('');

    response.next(soup);
    expect(component['result']()).toEqual({ page: soup });
    expect(component['found']()).toBe('1 recipe found');
  });

  it('tries again', async () => {
    browseRecipeCards.mockReturnValueOnce(throwError(() => new Error()));
    const { component } = await open('/app/recipes');
    expect(component['result']().error).toBe('The recipes could not be loaded.');

    component['attempt'].set(1);
    TestBed.tick();
    expect(component['result']().error).toBeUndefined();
    expect(component['found']()).toBe('No recipes found');
  });

  it.each([
    ['', 'No recipes yet. Add your first one.'],
    ['?scope=mine', 'You have no recipes yet.'],
    ['?scope=shared', 'Nobody has shared a recipe with you yet.'],
    ['?scope=mine&q=soup', 'No recipes found.'],
    ['?page=9', 'No recipes found.'],
  ])('says why there are no recipes for "%s"', async (query, text) => {
    const { component } = await open(`/app/recipes${query}`);
    expect(component['emptyText']()).toBe(text);
  });

  it('clears the filters, but not the scope', async () => {
    const { component, harness } = await open('/app/recipes?q=soup&tag=t1&scope=mine');
    expect(component['filtered']()).toBe(true);

    component['clearFilters']({ target: document.createElement('button') } as unknown as MouseEvent);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/app/recipes?scope=mine');
    expect(component['filtered']()).toBe(false);
  });
});
