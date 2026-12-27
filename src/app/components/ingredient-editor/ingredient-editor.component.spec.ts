import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { IngredientService, RecipeIngredientLine, UnitService } from '../../lib/api-client';
import { IngredientEditorComponent } from './ingredient-editor.component';

describe('IngredientEditorComponent', () => {
  const tomato: RecipeIngredientLine = { ingredient_id: 'i1', name: 'Tomato', quantity: '1', unit_id: 'u1', note: 'ripe', optional: true };
  const basil: RecipeIngredientLine = { ingredient_id: 'i2', name: 'Basil', quantity: '2', unit_id: 'u1' };

  function create() {
    TestBed.configureTestingModule({
      providers: [
        { provide: IngredientService, useValue: { getAllIngredient: () => of({ data: [{ id: 'i1', name: 'Tomato' }, { id: 'i2', name: 'Basil' }, { id: 'i3', name: 'Garlic' }] }) } },
        { provide: UnitService, useValue: { getAllUnits: () => of({ data: [{ id: 'u1', full_name: 'gram', short_name: 'g' }] }) } },
      ],
    });
    TestBed.overrideComponent(IngredientEditorComponent, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(IngredientEditorComponent);
    fixture.componentRef.setInput('ingredients', [tomato, basil]);
    return fixture.componentInstance;
  }

  it('changes a line and keeps its note', () => {
    const editor = create();
    editor['openForm'](tomato);
    editor['form'].controls.quantity.setValue(0.25);
    editor['saveLine']();

    expect(editor.ingredients()).toEqual([expect.objectContaining({ ingredient_id: 'i1', quantity: '0.25', note: 'ripe', optional: true }), basil]);
  });

  it('adds a line with the names to show', () => {
    const editor = create();
    editor['openForm'](null);
    editor['form'].patchValue({ ingredientId: 'i3', unitId: 'u1', quantity: 3 });
    editor['saveLine']();

    expect(editor.ingredients()[2]).toEqual({ ingredient_id: 'i3', name: 'Garlic', quantity: '3', unit_id: 'u1', unit_name: 'gram', unit_short_name: 'g', note: '', optional: false });
  });

  it('refuses an ingredient that is already in the recipe', () => {
    const editor = create();
    editor['openForm'](null);
    editor['form'].patchValue({ ingredientId: 'i2', unitId: 'u1', quantity: 3 });
    editor['saveLine']();

    expect(editor.ingredients()).toHaveLength(2);
  });

  it.each([{ quantity: 0 }, { quantity: null }, { unitId: null }, { ingredientId: null }])('refuses a line with %o', change => {
    const editor = create();
    editor['openForm'](tomato);
    editor['form'].patchValue(change);
    editor['saveLine']();

    expect(editor.ingredients()).toEqual([tomato, basil]);
    expect(editor['form'].touched).toBe(true);
  });

  it('changes the note and whether the line is optional', () => {
    const editor = create();
    editor['openForm'](basil);
    editor['form'].patchValue({ note: ' torn ', optional: true });
    editor['saveLine']();

    expect(editor.ingredients()[1]).toEqual(expect.objectContaining({ ingredient_id: 'i2', note: 'torn', optional: true }));
  });

  it('reorders lines by dragging and with the keyboard', () => {
    const editor = create();
    const key = new Event('keydown');
    editor['drop']({ previousIndex: 0, currentIndex: 1 } as CdkDragDrop<unknown>);
    expect(editor.ingredients()).toEqual([basil, tomato]);

    editor['moveWithKey'](key, 1, 0);
    expect(editor.ingredients()).toEqual([tomato, basil]);

    editor['moveWithKey'](key, 0, -1);
    editor['moveWithKey'](key, 1, 2);
    expect(editor.ingredients()).toEqual([tomato, basil]);
  });

  it('removes the confirmed lines', () => {
    const editor = create();
    editor['removing'] = [tomato];
    editor['removeLines']();

    expect(editor.ingredients()).toEqual([basil]);
  });
});
