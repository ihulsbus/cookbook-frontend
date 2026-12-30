import { Location } from '@angular/common';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { PagePositionService, RETURN, STAY } from './page-position.service';

@Component({ changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
class EmptyComponent {}

const LIST = '/app/recipes?q=soup';

describe('PagePositionService', () => {
  let main: HTMLElement;
  let router: Router;
  let service: PagePositionService;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EmptyComponent }])] });
    main = document.createElement('main');
    main.tabIndex = -1;
    document.body.append(main);
    router = TestBed.inject(Router);
    service = TestBed.inject(PagePositionService);
    await router.navigateByUrl(LIST);
    service.attach(main);
    main.scrollTop = 700;
  });

  afterEach(() => main.remove());

  /** The page fills after the navigation. */
  async function fill(): Promise<void> {
    main.scrollTop = 0;
    main.append(document.createElement('p'));
    await Promise.resolve();
  }

  it('starts a new page at the top, with the focus on it', async () => {
    (document.activeElement as HTMLElement).blur();
    await router.navigateByUrl('/app/recipes/r1');
    expect(main.scrollTop).toBe(0);
    expect(document.activeElement).toBe(main);
  });

  it('leaves the focus alone while a search changes the address', async () => {
    main.blur();
    await router.navigateByUrl('/app/recipes?q=soups');
    expect(document.activeElement).not.toBe(main);
    expect(main.scrollTop).toBe(0);
  });

  it('stays where it is when only the address changes', async () => {
    await router.navigateByUrl('/app/recipes?q=soup&x=1', { state: STAY });
    expect(main.scrollTop).toBe(700);
  });

  it('restores the position when going back to an address that was changed without moving', async () => {
    const changed = '/app/recipes?q=soup&x=1';
    await router.navigateByUrl(changed, { state: STAY });
    await router.navigateByUrl('/app/trash');
    router.initialNavigation(); // listens to the browser's history
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe(changed));
    await fill();
    expect(main.scrollTop).toBe(700);
  });

  it('returns to the place in the list, also after editing the recipe', async () => {
    await router.navigateByUrl('/app/recipes/r1');
    await router.navigateByUrl('/app/recipes/r1/edit');
    await router.navigateByUrl('/app/recipes/r1');
    expect(router.serializeUrl(service.placeBeforeRecipe())).toBe(LIST);

    await router.navigateByUrl(service.placeBeforeRecipe(), { state: RETURN });
    await fill();
    expect(main.scrollTop).toBe(700);
  });

  it('returns with the back button of the browser, until the user scrolls', async () => {
    await router.navigateByUrl('/app/recipes/r1');
    router.initialNavigation(); // listens to the browser's history
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe(LIST));
    await fill();
    expect(main.scrollTop).toBe(700);

    document.dispatchEvent(new Event('wheel'));
    await fill();
    expect(main.scrollTop).toBe(0);
  });

  it('goes to all recipes when a recipe was opened directly', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(TestBed.inject(PagePositionService).placeBeforeRecipe().toString()).toBe('/app/recipes');
  });
});
