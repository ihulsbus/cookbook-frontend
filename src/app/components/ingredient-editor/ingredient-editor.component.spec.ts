import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { RecipeIngredientLine, UnitService } from '../../lib/api-client';
import { IngredientEditorComponent } from './ingredient-editor.component';

describe('IngredientEditorComponent', () => {
  const tomato: RecipeIngredientLine = { ingredient_id: 'i1', name: 'Tomato', quantity: '1', unit_id: 'u1', note: 'ripe', optional: true };
  const basil: RecipeIngredientLine = { ingredient_id: 'i2', name: 'Basil', quantity: '2', unit_id: 'u1' };

  const messages = { add: vi.fn(), clear: vi.fn() };

  const getAllUnits = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    getAllUnits.mockReturnValue(of({ data: [{ id: 'u1', full_name: 'gram', short_name: 'g' }] }));
  });

  function create(lines = [tomato, basil]) {
    TestBed.configureTestingModule({
      providers: [
        { provide: MessageService, useValue: messages },
        { provide: UnitService, useValue: { getAllUnits } },
      ],
    });
    TestBed.overrideComponent(IngredientEditorComponent, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(IngredientEditorComponent);
    fixture.componentRef.setInput('ingredients', lines);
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
    editor['form'].patchValue({ ingredient: { id: 'i3', name: 'Garlic' }, unitId: 'u1', quantity: 3 });
    editor['saveLine']();

    expect(editor.ingredients()[2]).toEqual({ ingredient_id: 'i3', name: 'Garlic', quantity: '3', unit_id: 'u1', unit_name: 'gram', unit_short_name: 'g', note: '', optional: false });
  });

  it('refuses an ingredient that is already in the recipe', () => {
    const editor = create();
    editor['openForm'](null);
    editor['form'].patchValue({ ingredient: { id: 'i2', name: 'Basil' }, unitId: 'u1', quantity: 3 });
    editor['saveLine']();

    expect(editor.ingredients()).toHaveLength(2);
  });

  it.each([{ quantity: 0 }, { quantity: null }, { unitId: null }, { ingredient: null }, { ingredient: { id: 'i2', name: 'Basil' } }])('refuses a line with %o', change => {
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

  it('accepts an ingredient without an amount, and shows none', () => {
    const editor = create();
    editor['openForm'](tomato);
    editor['form'].patchValue({ quantity: null, unitId: null });
    editor['saveLine']();

    const line = editor.ingredients()[0];
    expect(line).toEqual(expect.objectContaining({ quantity: '0', unit_id: undefined, unit_name: undefined }));
    expect(editor['amount'](line)).toBe('');
    editor['openForm'](line);
    expect(editor['form'].controls.quantity.value).toBeNull();
  });

  describe('with sections', () => {
    const sauceTomato = { ...tomato, section: 'Sauce' };
    const oil: RecipeIngredientLine = { ingredient_id: 'i3', name: 'Oil', quantity: '1', unit_id: 'u1', section: 'Topping' };
    const names = (editor: IngredientEditorComponent) => editor['rows']().map(row => ('heading' in row ? `# ${row.heading}` : row.name));

    it('shows new sections, and puts new ingredients in the last one', () => {
      const editor = create();
      for (const name of [' Sauce ', 'Topping']) {
        editor['openSection'](null);
        editor['sectionName'].setValue(name);
        editor['saveSection']();
      }
      expect(names(editor)).toEqual(['Tomato', 'Basil', '# Sauce', '# Topping']);
      expect(editor['hasLines']('Topping')).toBe(false);

      editor['openForm'](null);
      editor['form'].patchValue({ ingredient: { id: 'i1', name: 'Tomato' } });
      editor['saveLine']();
      expect(editor.ingredients()[2]).toEqual(expect.objectContaining({ ingredient_id: 'i1', section: 'Topping' }));
      expect(names(editor)).toEqual(['Tomato', 'Basil', '# Sauce', '# Topping', 'Tomato']);
    });

    it.each(['', ' ', 'sauce'])('refuses a section named "%s"', name => {
      const editor = create([sauceTomato]);
      editor['openSection'](null);
      editor['sectionName'].setValue(name);
      editor['saveSection']();

      expect(editor['sections']()).toEqual(['', 'Sauce']);
      expect(editor['sectionVisible']).toBe(true);
    });

    it('renames a section in place', () => {
      const editor = create([basil, sauceTomato, oil]);
      editor['openSection']('Sauce');
      editor['sectionName'].setValue('sauce');
      editor['saveSection']();

      expect(names(editor)).toEqual(['Basil', '# sauce', 'Tomato', '# Topping', 'Oil']);
      expect(editor.ingredients()[1].section).toBe('sauce');
    });

    it('moves a line into another section and back', () => {
      const editor = create([basil, sauceTomato, oil]);
      const key = new Event('keydown');
      editor['moveWithKey'](key, 0, 1);
      expect(names(editor)).toEqual(['# Sauce', 'Basil', 'Tomato', '# Topping', 'Oil']);
      expect(editor['moveLabel'](editor.ingredients()[0])).toContain('Move Basil, 1 of 2 in Sauce.');

      editor['moveWithKey'](key, 1, 0);
      expect(editor.ingredients()).toEqual([{ ...basil, section: undefined }, sauceTomato, oil]);
    });

    it('does not move a line to a section that has the ingredient', () => {
      const editor = create([tomato, sauceTomato]);
      editor['drop']({ previousIndex: 0, currentIndex: 2 } as CdkDragDrop<unknown>);
      editor['drop']({ previousIndex: 2, currentIndex: 0 } as CdkDragDrop<unknown>);

      expect(editor.ingredients()).toEqual([tomato, sauceTomato]);
      expect(messages.add).toHaveBeenCalledTimes(2);
    });

    it('removes a heading and keeps its ingredients', () => {
      const editor = create([sauceTomato, oil, basil]);
      editor['removeSection']('Topping');
      expect(names(editor)).toEqual(['Basil', '# Sauce', 'Tomato', 'Oil']);

      editor['removeSection']('Sauce');
      expect(names(editor)).toEqual(['Basil', 'Tomato', 'Oil']);
      expect(editor['sections']()).toEqual(['']);
    });

    it('does not join sections that share an ingredient', () => {
      const editor = create([tomato, sauceTomato]);
      editor['removeSection']('Sauce');

      expect(editor.ingredients()).toEqual([tomato, sauceTomato]);
      expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.stringContaining('Tomato') }));
    });

    it('moves a section up with its ingredients', () => {
      const editor = create([basil, sauceTomato, oil]);
      editor['moveSectionUp']('Topping');

      expect(names(editor)).toEqual(['Basil', '# Topping', 'Oil', '# Sauce', 'Tomato']);
      expect(editor.ingredients()).toEqual([basil, oil, sauceTomato]);
    });

    it('lets only ingredients be selected', () => {
      const editor = create([sauceTomato]);
      const [heading, line] = editor['rows']();
      expect(editor['isSelectable']({ data: heading })).toBe(false);
      expect(editor['isSelectable']({ data: line })).toBe(true);
      expect(editor['trackRow'](0, heading)).toBe('Sauce');
    });
  });

  it('loads the units again after a failure', () => {
    const editor = create();
    const gram = { id: 'u1', full_name: 'gram', short_name: 'g' };
    getAllUnits.mockReturnValueOnce(throwError(() => new Error()));
    editor['unitCatalog'].failed.set(true);
    editor['loadUnits']();
    expect(editor['unitsError']()).toBe('The units could not be loaded.');

    editor['loadUnits']();
    expect(editor['unitsError']()).toBe('');
    expect(editor['units']()).toEqual([gram]);
  });
});
