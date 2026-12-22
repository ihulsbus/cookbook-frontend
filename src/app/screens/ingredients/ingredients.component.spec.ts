import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { Ingredient, IngredientService } from '../../lib/api-client';
import { IngredientsComponent } from './ingredients.component';

describe('IngredientsComponent', () => {
  it('reloads only after every deletion, and says which one failed', () => {
    const slow = new Subject<void>();
    const add = vi.fn();
    const getAllIngredient = vi.fn(() => of({ data: [] }));
    const inUse = throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'in use' } }));
    TestBed.configureTestingModule({
      providers: [
        { provide: IngredientService, useValue: { getAllIngredient, deleteIngredient: (id: string) => (id === 'i1' ? slow : inUse) } },
        { provide: MessageService, useValue: { add } },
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
});
