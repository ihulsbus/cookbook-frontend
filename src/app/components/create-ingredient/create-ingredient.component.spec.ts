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
    component['name'].setValue('Tomatos ');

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
    component['name'].setValue('Leek');

    component['create']();
    component['create']();
    expect(createIngredient).toHaveBeenCalledExactlyOnceWith(false, { name: 'Leek' });

    response.error(new HttpErrorResponse({ status: 500 }));
    expect(component['saving']()).toBe(false);
  });
});
