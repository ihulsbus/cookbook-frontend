import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { BffService } from '../../lib/api-client';
import { RecipeCreateComponent } from './recipe-create.component';

describe('RecipeCreateComponent', () => {
  const createFullRecipe = vi.fn();
  const navigate = vi.fn();
  const messages = { add: vi.fn(), clear: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: BffService, useValue: { createFullRecipe } },
        { provide: Router, useValue: { navigate } },
        { provide: MessageService, useValue: messages },
      ],
    });
  });

  function open() {
    const component = TestBed.createComponent(RecipeCreateComponent).componentInstance;
    component['open']();
    return component;
  }

  it('keeps what was typed until the recipe is created', () => {
    open()['form'].patchValue({ name: 'Soup', description: 'Warm' });

    const component = open(); // the page was left in between
    expect(component['form'].value).toEqual({ name: 'Soup', description: 'Warm', servings: 2 });

    createFullRecipe.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
    component['create']();
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
    expect(component['form'].value.name).toBe('Soup');

    createFullRecipe.mockReturnValueOnce(of({ recipe_id: 'r1' }));
    component['create']();
    component['create'](); // Enter, while the edit page opens
    expect(createFullRecipe).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenCalledWith(['/app/recipes', 'r1', 'edit']);
    expect(open()['form'].value).toEqual({ name: '', description: '', servings: 2 });
  });

  it('asks for a title', () => {
    const component = open();
    component['create']();
    expect(createFullRecipe).not.toHaveBeenCalled();
    expect(component['invalid'](component['form'].controls.name)).toBe(true);
  });
});
