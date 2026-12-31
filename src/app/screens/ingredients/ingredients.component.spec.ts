import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { Ingredient, IngredientService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { IngredientsComponent } from './ingredients.component';

describe('IngredientsComponent', () => {
  const admin = { provide: AuthService, useValue: { isAdmin: () => true } };

  it('reloads only after every deletion, and says which one failed', () => {
    const slow = new Subject<void>();
    const add = vi.fn();
    const getAllIngredient = vi.fn(() => of({ data: [] }));
    const inUse = throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'in use' } }));
    TestBed.configureTestingModule({
      providers: [
        { provide: IngredientService, useValue: { getAllIngredient, deleteIngredient: (id: string) => (id === 'i1' ? slow : inUse) } },
        { provide: MessageService, useValue: { add, clear: vi.fn() } },
        admin,
      ],
    });
    TestBed.overrideComponent(IngredientsComponent, { set: { template: '', imports: [] } });
    const component = TestBed.createComponent(IngredientsComponent).componentInstance;
    TestBed.tick();
    component['deleting'] = [{ id: 'i1', name: 'Tomato' }, { id: 'i2', name: 'Basil' }] as Ingredient[];

    component['delete']();
    expect(getAllIngredient).toHaveBeenCalledTimes(1);

    slow.next();
    slow.complete();
    expect(getAllIngredient).toHaveBeenCalledTimes(2);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: '1 ingredient deleted' }));
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'Basil: in use' }));
  });

  describe('with ingredients', () => {
    const service = { getAllIngredient: vi.fn(), updateIngredient: vi.fn(), getIngredientAllergens: vi.fn(), updateIngredientAllergens: vi.fn() };
    const honey: Ingredient = { id: 'i1', name: 'Honey', density_g_per_ml: '1.42' };

    beforeEach(() => {
      vi.resetAllMocks();
      service.getAllIngredient.mockReturnValue(of({ data: [honey], pagination: { total: 60 } }));
    });

    function create() {
      TestBed.configureTestingModule({
        providers: [{ provide: IngredientService, useValue: service }, { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } }, admin],
      });
      TestBed.overrideComponent(IngredientsComponent, { set: { template: '', imports: [] } });
      const component = TestBed.createComponent(IngredientsComponent).componentInstance;
      TestBed.tick();
      return component;
    }

    it('asks the backend for each page, and starts over for a search', () => {
      vi.useFakeTimers();
      const component = create();
      component['goTo']({ first: 50, rows: 25 });
      expect(service.getAllIngredient).toHaveBeenLastCalledWith(3, 25, undefined, undefined, undefined);

      component['searchText'].next('ho');
      component['searchText'].next('hon ');
      vi.advanceTimersByTime(300);
      vi.useRealTimers();
      expect(service.getAllIngredient).toHaveBeenCalledTimes(3);
      expect(service.getAllIngredient).toHaveBeenLastCalledWith(1, 25, undefined, 'hon', undefined);
    });

    it('goes back a page when the last one became empty', () => {
      const component = create();
      service.getAllIngredient.mockReturnValueOnce(of({ data: null }));
      component['goTo']({ first: 25, rows: 25 });

      expect(component['first']()).toBe(0);
      expect(component['ingredients']()).toEqual([honey]);
    });

    it('can clear the density', () => {
      service.updateIngredient.mockReturnValue(of(honey));
      const component = create();
      component['edit'](honey);
      expect(component['form'].getRawValue()).toEqual({ name: 'Honey', density: 1.42, gramsPerPiece: null });

      component['form'].patchValue({ density: null, gramsPerPiece: 21 });
      component['save'](honey);

      expect(service.updateIngredient).toHaveBeenCalledWith('i1', { id: 'i1', name: 'Honey', density_g_per_ml: null, grams_per_piece: '21' });
      expect(component['editing']).toBeNull();
    });

    it('does not save a density of 0, and stays open when saving fails', () => {
      service.updateIngredient.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'ingredient already exists' } })));
      const component = create();
      component['edit'](honey);
      component['form'].patchValue({ density: 0 });
      component['save'](honey);
      expect(service.updateIngredient).not.toHaveBeenCalled();

      component['form'].patchValue({ density: 1 });
      component['save'](honey);
      expect(component['editing']).toBe(honey);
      expect(component['saving']()).toBe(false);
    });
  });

  describe('on the page', () => {
    const honey: Ingredient = { id: 'i1', name: 'Honey', density_g_per_ml: '1.42' };
    const service = { getAllIngredient: vi.fn(), updateIngredient: vi.fn(), getIngredientAllergens: vi.fn(), updateIngredientAllergens: vi.fn() };

    const allergens = [{ allergen: 'gluten', state: 'unknown' }, { allergen: 'milk', state: 'contains' }, { allergen: 'nuts', state: 'unknown' }];

    beforeEach(() => {
      vi.resetAllMocks();
      service.getIngredientAllergens.mockReturnValue(of({ allergens }));
    });

    function open() {
      TestBed.configureTestingModule({
        providers: [provideRouter([]), { provide: IngredientService, useValue: service }, { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } }, admin],
      });
      const fixture = TestBed.createComponent(IngredientsComponent);
      fixture.detectChanges();
      return { fixture, component: fixture.componentInstance, element: fixture.nativeElement as HTMLElement };
    }

    it('loads the ingredients again after a failure, and says how many there are', () => {
      service.getAllIngredient.mockReturnValueOnce(throwError(() => new Error())).mockReturnValue(of({ data: [honey], pagination: { total: 1 } }));
      const { fixture, element } = open();
      const error = element.querySelector('app-load-error')!;
      expect(error.textContent).toContain('The ingredients could not be loaded.');
      expect(element.querySelector('output')?.textContent).toBe('');

      error.querySelector('button')!.click();
      fixture.detectChanges();
      expect(element.querySelector('app-load-error')).toBeNull();
      expect(element.querySelector('output')?.textContent).toBe('1 ingredient found');
    });

    it('saves with Enter, but links the errors to their fields first', () => {
      service.getAllIngredient.mockReturnValue(of({ data: [honey] }));
      service.updateIngredient.mockReturnValue(of(honey));
      const { fixture, component } = open();
      component['edit'](honey);
      fixture.detectChanges();
      const name = document.querySelector<HTMLInputElement>('#edit-name')!;
      const submit = () => {
        name.form!.dispatchEvent(new Event('submit'));
        fixture.detectChanges();
      };

      component['form'].setValue({ name: ' ', density: 0, gramsPerPiece: 0 });
      submit();
      expect(name.getAttribute('aria-describedby')).toBe('edit-name-error');
      expect(document.querySelector('#edit-density')?.getAttribute('aria-describedby')).toBe('edit-density-error');
      expect(service.updateIngredient).not.toHaveBeenCalled();

      component['form'].setValue({ name: 'Honey', density: 1.4, gramsPerPiece: null });
      submit();
      expect(name.hasAttribute('aria-invalid')).toBe(false);
      expect(service.updateIngredient).toHaveBeenCalledOnce();
      expect(component['editing']).toBeNull();
    });
  });

  describe('allergens', () => {
    const flour: Ingredient = { id: 'i1', name: 'Flour' };
    const service = { getAllIngredient: vi.fn(), updateIngredient: vi.fn(), getIngredientAllergens: vi.fn(), updateIngredientAllergens: vi.fn() };
    const add = vi.fn();

    beforeEach(() => {
      vi.resetAllMocks();
      service.getAllIngredient.mockReturnValue(of({ data: [flour] }));
      service.updateIngredient.mockReturnValue(of(flour));
      service.updateIngredientAllergens.mockReturnValue(of({}));
      service.getIngredientAllergens.mockReturnValue(of({
        allergens: [{ allergen: 'gluten', state: 'unknown' }, { allergen: 'milk', state: 'contains' }, { allergen: 'nuts', state: 'unknown' }],
      }));
    });

    function edit() {
      TestBed.configureTestingModule({
        providers: [provideRouter([]), { provide: IngredientService, useValue: service }, { provide: MessageService, useValue: { add, clear: vi.fn() } }, admin],
      });
      const fixture = TestBed.createComponent(IngredientsComponent);
      fixture.detectChanges();
      fixture.componentInstance['edit'](flour);
      fixture.detectChanges();
      const click = (label: string, within: ParentNode = document) => {
        [...within.querySelectorAll<HTMLElement>('button, p-togglebutton')].find(button => button.textContent.trim() === label)!.click();
        fixture.detectChanges();
      };
      return { component: fixture.componentInstance, click };
    }

    const row = (allergen: string) => document.querySelector(`#edit-allergen-${allergen}`)!.closest('li')!;

    it('saves only what changed', () => {
      const { component, click } = edit();
      click('Contains', row('gluten'));
      component['save'](flour);
      expect(service.updateIngredientAllergens).toHaveBeenCalledExactlyOnceWith('i1', { allergens: [{ allergen: 'gluten', state: 'contains' }] });
      expect(component['editing']).toBeNull();
    });

    it('sets the rest to free only after a confirmation', () => {
      const { component, click } = edit();
      click('Contains', row('gluten'));
      click('Set the rest to Free from');
      expect(document.body.textContent).toContain('These are still unknown: Nuts.');
      component['save'](flour);
      expect(service.updateIngredientAllergens).toHaveBeenLastCalledWith('i1', { allergens: [{ allergen: 'gluten', state: 'contains' }] });
    });

    it('fills in the rest', () => {
      const { component, click } = edit();
      click('Set the rest to Free from');
      click('Set to Free from');
      component['save'](flour);
      expect(service.updateIngredientAllergens).toHaveBeenCalledExactlyOnceWith('i1', { allergens: [{ allergen: 'gluten', state: 'free' }, { allergen: 'nuts', state: 'free' }] });
    });

    it('stays open when they cannot be saved', () => {
      service.updateIngredientAllergens.mockReturnValue(throwError(() => new Error()));
      const { component, click } = edit();
      click('Free from', row('nuts'));
      component['save'](flour);
      expect(component['editing']).toBe(flour);
      expect(add).toHaveBeenCalledWith(expect.objectContaining({ summary: 'Not saved' }));
    });

    it('changes nothing when they could not be loaded, and loads them again', () => {
      service.getIngredientAllergens.mockReturnValueOnce(throwError(() => new Error()));
      const { component, click } = edit();
      expect(document.body.textContent).toContain('The allergens could not be loaded.');
      click('Try again');
      expect(row('milk')).not.toBeNull();
      component['save'](flour);
      expect(service.updateIngredientAllergens).not.toHaveBeenCalled();
    });
  });

  describe('missing values', () => {
    const flour: Ingredient = { id: 'i1', name: 'Flour', missing_in_recipes: 3 };
    const getAllIngredient = vi.fn();

    beforeEach(() => getAllIngredient.mockReset().mockReturnValue(of({ data: [flour], pagination: { total: 60 } })));

    async function open(url: string, isAdmin: boolean) {
      TestBed.configureTestingModule({
        providers: [
          provideRouter(['app/ingredients', 'app/admin/ingredients'].map(path => ({ path, component: IngredientsComponent })), withComponentInputBinding()),
          { provide: IngredientService, useValue: { getAllIngredient } },
          { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } },
          { provide: AuthService, useValue: { isAdmin: signal(isAdmin) } },
        ],
      });
      const harness = await RouterTestingHarness.create();
      const component = await harness.navigateByUrl(url, IngredientsComponent);
      harness.detectChanges();
      return { harness, component, element: harness.routeNativeElement! };
    }

    it.each(['/app/ingredients', '/app/admin/ingredients'])('starts at the first page when it is turned on or off, shows the number of recipes, and stays on %s', async path => {
      const { harness, component, element } = await open(path, true);
      expect(getAllIngredient).toHaveBeenCalledExactlyOnceWith(1, 25, undefined, undefined, undefined);
      expect(element.textContent).not.toContain('Recipes');
      component['goTo']({ first: 25, rows: 25 });

      element.querySelector<HTMLInputElement>('#missing')!.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(TestBed.inject(Router).url).toBe(`${path}?missing=true`);
      expect(getAllIngredient).toHaveBeenLastCalledWith(1, 25, undefined, undefined, 'true');
      expect([...element.querySelectorAll('tbody td')].map(cell => cell.textContent.trim())).toContain('3');

      component['showGap'](undefined);
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(TestBed.inject(Router).url).toBe(path);
      expect(getAllIngredient).toHaveBeenLastCalledWith(1, 25, undefined, undefined, undefined);
    });

    it('shows unknown allergens instead, for a second switch', async () => {
      const { harness, element } = await open('/app/ingredients?missing=true', true);
      element.querySelector<HTMLInputElement>('#unknown-allergens')!.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(TestBed.inject(Router).url).toBe('/app/ingredients?missing=allergens');
      expect(getAllIngredient).toHaveBeenLastCalledWith(1, 25, undefined, undefined, 'allergens');
      await harness.fixture.whenStable(); // the switches follow a moment later
      harness.detectChanges();
      expect(element.querySelector<HTMLInputElement>('#missing')!.checked).toBe(false);
    });

    it('says when nothing is missing', async () => {
      getAllIngredient.mockReturnValue(of({ data: [], pagination: { total: 0 } }));
      expect((await open('/app/ingredients?missing=true', true)).element.textContent).toContain('No missing values.');
    });

    it('is for admins only', async () => {
      const { element } = await open('/app/ingredients?missing=true', false);
      expect(element.querySelector('#missing')).toBeNull();
      expect(getAllIngredient).toHaveBeenCalledExactlyOnceWith(1, 25, undefined, undefined, undefined);
    });
  });
});
