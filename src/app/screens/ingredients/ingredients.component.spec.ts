import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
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
        { provide: MessageService, useValue: { add } },
        admin,
      ],
    });
    TestBed.overrideComponent(IngredientsComponent, { set: { template: '', imports: [] } });
    const component = TestBed.createComponent(IngredientsComponent).componentInstance;
    component['deleting'] = [{ id: 'i1', name: 'Tomato' }, { id: 'i2', name: 'Basil' }] as Ingredient[];

    component['delete']();
    expect(getAllIngredient).toHaveBeenCalledTimes(1);

    slow.next();
    slow.complete();
    expect(getAllIngredient).toHaveBeenCalledTimes(2);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', detail: '1 ingredient(s)' }));
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'Basil: in use' }));
  });

  describe('with ingredients', () => {
    const service = { getAllIngredient: vi.fn(), updateIngredient: vi.fn() };
    const honey: Ingredient = { id: 'i1', name: 'Honey', density_g_per_ml: '1.42' };

    beforeEach(() => {
      vi.resetAllMocks();
      service.getAllIngredient.mockReturnValue(of({ data: [honey], pagination: { total: 60 } }));
    });

    function create() {
      TestBed.configureTestingModule({
        providers: [{ provide: IngredientService, useValue: service }, { provide: MessageService, useValue: { add: vi.fn() } }, admin],
      });
      TestBed.overrideComponent(IngredientsComponent, { set: { template: '', imports: [] } });
      return TestBed.createComponent(IngredientsComponent).componentInstance;
    }

    it('asks the backend for each page, and starts over for a search', () => {
      vi.useFakeTimers();
      const component = create();
      component['goTo']({ first: 50, rows: 25 });
      expect(service.getAllIngredient).toHaveBeenLastCalledWith(3, 25, undefined, undefined);

      component['searchText'].next('ho');
      component['searchText'].next('hon ');
      vi.advanceTimersByTime(300);
      vi.useRealTimers();
      expect(service.getAllIngredient).toHaveBeenCalledTimes(3);
      expect(service.getAllIngredient).toHaveBeenLastCalledWith(1, 25, undefined, 'hon');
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
});
