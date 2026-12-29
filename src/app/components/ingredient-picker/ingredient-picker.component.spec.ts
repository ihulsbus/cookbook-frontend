import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { IngredientService } from '../../lib/api-client';
import { IngredientPickerComponent, PickedIngredient } from './ingredient-picker.component';

describe('IngredientPickerComponent', () => {
  const service = { suggestIngredient: vi.fn(), createIngredient: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };
  const tomato = { id: 'i1', name: 'Tomato' };
  const creating = (newName: string) => ({ id: null, name: `Create "${newName}"`, newName });
  const refuse = (error: string) => throwError(() => new HttpErrorResponse({ status: 409, error: { error, candidates: [tomato] } }));

  beforeEach(() => vi.resetAllMocks());

  function create(value: PickedIngredient | null = null) {
    TestBed.configureTestingModule({
      providers: [{ provide: IngredientService, useValue: service }, { provide: MessageService, useValue: messages }],
    });
    const control = new FormControl<PickedIngredient | null>(value);
    const fixture = TestBed.createComponent(IngredientPickerComponent);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('inputId', 'picker');
    fixture.componentRef.setInput('labelId', 'label');
    fixture.detectChanges();
    return { control, picker: fixture.componentInstance };
  }

  it('offers to create a name that does not exist yet', () => {
    service.suggestIngredient.mockReturnValue(of([tomato]));
    const { picker } = create();

    picker['searches'].next(' tom ');
    expect(picker['options']()).toEqual([tomato, creating('tom')]);

    picker['searches'].next('TOMATO');
    expect(picker['options']()).toEqual([tomato]);
  });

  it('keeps working after a failed search', () => {
    service.suggestIngredient.mockReturnValueOnce(throwError(() => new Error('down'))).mockReturnValue(of(null));
    const { picker } = create();

    picker['searches'].next('tom');
    expect(picker['searchFailed']()).toBe(true);
    expect(picker['options']()).toEqual([]);

    picker['searches'].next('tomb');
    expect(picker['searchFailed']()).toBe(false);
    expect(picker['options']()).toEqual([creating('tomb')]);
  });

  it('forgets the picked ingredient when the text changes', () => {
    const { control, picker } = create(tomato);
    picker['typing']();
    expect(control.value).toBeNull();
  });

  it('only keeps showing existing ingredients while searching again', () => {
    const { picker } = create();
    picker['autocomplete']().overlayVisible.set(true);
    picker['options'].set([tomato, creating('tom')]);
    picker['typing']();
    expect(picker['options']()).toEqual([tomato]);

    picker['options'].set([creating('tomb')]);
    picker['typing']();
    expect(picker['options']()).toBeNull();
  });

  it('does not bring back an earlier search', () => {
    const { picker } = create();
    picker['options'].set([tomato]);
    picker['typing']();
    expect(picker['options']()).toBeNull();
  });

  it('creates and picks a new ingredient', () => {
    service.createIngredient.mockReturnValue(of({ id: 'i2', name: 'Basil', created_at: 'now' }));
    const { control, picker } = create();
    picker['select'](creating('Basil'));

    expect(service.createIngredient).toHaveBeenCalledWith(false, { name: 'Basil' });
    expect(control.value).toEqual({ id: 'i2', name: 'Basil' });
  });

  it('asks before creating a similar name, and can create it anyway', () => {
    service.createIngredient.mockReturnValueOnce(refuse('similar ingredient exists')).mockReturnValue(of({ id: 'i2', name: 'Tomatos' }));
    const { control, picker } = create();
    picker['select'](creating('Tomatos'));

    expect(control.value).toBeNull();
    expect(picker['similar']()).toEqual({ candidates: [tomato], exact: false });

    picker['create'](picker['newName'](), true);
    expect(service.createIngredient).toHaveBeenLastCalledWith(true, { name: 'Tomatos' });
    expect(control.value).toEqual({ id: 'i2', name: 'Tomatos' });
    expect(picker['similar']()).toBeNull();
  });

  it('picks an existing ingredient instead', () => {
    service.createIngredient.mockReturnValue(refuse('ingredient already exists'));
    const { control, picker } = create();
    picker['select'](creating('tomáto'));
    expect(picker['similar']()?.exact).toBe(true);

    picker['pick'](tomato);
    expect(control.value).toEqual(tomato);
  });

  it('shows any other error', () => {
    service.createIngredient.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const { picker } = create();
    picker['select'](creating('Basil'));
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
  });
});
