import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { IngredientService } from '../../lib/api-client';
import { CreateIngredientComponent } from './create-ingredient.component';

describe('CreateIngredientComponent', () => {
  it('names similar ingredients, and creates a new one anyway on request', () => {
    const refusal = new HttpErrorResponse({ status: 409, error: { error: 'similar', candidates: [{ id: 'i1', name: 'Tomato' }, { id: 'i2', name: 'Tomatillo' }] } });
    const createIngredient = vi.fn().mockReturnValueOnce(throwError(() => refusal)).mockReturnValue(of({ id: 'i3', name: 'Tomatos' }));
    TestBed.configureTestingModule({
      providers: [{ provide: IngredientService, useValue: { createIngredient } }, { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } }],
    });
    const component = TestBed.createComponent(CreateIngredientComponent).componentInstance;
    const created = vi.fn();
    component.createdIngredient.subscribe(created);
    component['open']();
    component['form'].controls.name.setValue('Tomatos ');

    component['create']();
    expect(component['similarNames']()).toBe('Tomato, Tomatillo');
    expect(created).not.toHaveBeenCalled();

    component['create']();
    expect(createIngredient).toHaveBeenLastCalledWith(true, { name: 'Tomatos' });
    expect(created).toHaveBeenCalled();
    expect(component['visible']).toBe(false);
  });

  it('sends a new ingredient only once', () => {
    const response = new Subject<never>();
    const createIngredient = vi.fn(() => response);
    TestBed.configureTestingModule({
      providers: [{ provide: IngredientService, useValue: { createIngredient } }, { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } }],
    });
    const component = TestBed.createComponent(CreateIngredientComponent).componentInstance;
    component['form'].controls.name.setValue('Leek');

    component['create']();
    component['create']();
    expect(createIngredient).toHaveBeenCalledExactlyOnceWith(false, { name: 'Leek' });

    response.error(new HttpErrorResponse({ status: 500 }));
    expect(component['saving']()).toBe(false);
  });

  describe('with weights', () => {
    const createIngredient = vi.fn();
    const suggestIngredient = vi.fn();

    function open(): CreateIngredientComponent {
      createIngredient.mockReset().mockReturnValue(of({ id: 'i1', name: 'Pouring cream' }));
      suggestIngredient.mockReset();
      TestBed.configureTestingModule({
        providers: [{ provide: IngredientService, useValue: { createIngredient, suggestIngredient } }, { provide: MessageService, useValue: { add: vi.fn(), clear: vi.fn() } }],
      });
      const component = TestBed.createComponent(CreateIngredientComponent).componentInstance;
      component['open']();
      component['form'].controls.name.setValue('Pouring cream');
      return component;
    }

    it('stores the weight of 100 ml as a density', () => {
      const component = open();
      component['form'].patchValue({ density: 101, gramsPerPiece: 50 });
      component['create']();
      expect(createIngredient).toHaveBeenCalledWith(false, { name: 'Pouring cream', density_g_per_ml: '1.01', grams_per_piece: '50' });
    });

    it('leaves empty weights out of the request', () => {
      open()['create']();
      expect(JSON.stringify(createIngredient.mock.calls[0][1])).toBe('{"name":"Pouring cream"}');
    });

    it('does not send 0, and says why', () => {
      const component = open();
      component['form'].patchValue({ density: 0 });
      component['create']();
      expect(createIngredient).not.toHaveBeenCalled();
      expect(component['invalid'](component['form'].controls.density)).toBe(true);
    });

    it('keeps the weights when creating a similar ingredient anyway', () => {
      const component = open();
      const refusal = new HttpErrorResponse({ status: 409, error: { error: 'similar', candidates: [{ id: 'i2', name: 'Single cream' }] } });
      createIngredient.mockReturnValueOnce(throwError(() => refusal));
      component['form'].patchValue({ density: 101 });
      component['create']();
      component['create']();
      expect(createIngredient).toHaveBeenLastCalledWith(true, { name: 'Pouring cream', density_g_per_ml: '1.01' });
    });

    it.each([
      ['both values', { density_g_per_ml: '1.0100', grams_per_piece: '30.0000' }, { density: 101, gramsPerPiece: 30 }, 'Copied from Single cream.'],
      ['only a density', { density_g_per_ml: '1.0100' }, { density: 101, gramsPerPiece: 8 }, 'Copied from Single cream.'],
      ['only a weight per piece', { density_g_per_ml: null, grams_per_piece: '30' }, { density: 7, gramsPerPiece: 30 }, 'Copied from Single cream.'],
      ['no values', {}, { density: 7, gramsPerPiece: 8 }, 'Single cream has no weights to copy.'],
    ])('copies from an ingredient with %s', (_, values, expected, message) => {
      const component = open();
      component['form'].patchValue({ density: 7, gramsPerPiece: 8 });
      component['copy']({ id: 'i2', name: 'Single cream', ...values });
      expect(component['form'].value).toMatchObject(expected);
      expect(component['copyMessage']()).toBe(message);
    });

    it('keeps searching after a search failed', () => {
      const component = open();
      const cream = { id: 'i2', name: 'Single cream' };
      suggestIngredient.mockReturnValueOnce(throwError(() => new Error())).mockReturnValue(of([cream]));

      component['searches'].next('cre');
      expect(component['searchFailed']()).toBe(true);

      component['searches'].next(' cream ');
      expect(suggestIngredient).toHaveBeenLastCalledWith('cream');
      expect(component['searchFailed']()).toBe(false);
      expect(component['sources']()).toEqual([cream]);
    });
  });
});
