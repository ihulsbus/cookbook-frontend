import { TestBed } from '@angular/core/testing';
import { RecipeAllergens, RecipeIngredientLine } from '../../lib/api-client';
import { RecipeAllergensComponent } from './recipe-allergens.component';

describe('RecipeAllergensComponent', () => {
  const lines: RecipeIngredientLine[] = [{ ingredient_id: 'i1', name: 'Flour', quantity: '1' }, { ingredient_id: 'i2', name: 'Stock', quantity: '1' }, { ingredient_id: 'i3', quantity: '1' }];

  function open(allergens: Partial<RecipeAllergens>, ingredients = lines) {
    const fixture = TestBed.createComponent(RecipeAllergensComponent);
    fixture.componentRef.setInput('allergens', { recipe_id: 'r1', contains: [], unknown: [], unknown_ingredient_ids: [], ...allergens });
    fixture.componentRef.setInput('ingredients', ingredients);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { element, click: () => { element.querySelector('button')!.click(); fixture.detectChanges(); } };
  }

  it('shows and hides which ingredients contain an allergen', () => {
    const { element, click } = open({ contains: [{ allergen: 'gluten', optional_only: true, ingredient_ids: ['i1', 'i3'] }] });
    const details = element.querySelector('#allergen-details')!;
    expect(details.textContent.trim()).toBe('');

    click();
    expect(details.textContent).toContain('Gluten is in: Flour, unknown ingredient.');
    expect(details.textContent).toContain('Only optional ingredients contain it.');
    expect(element.querySelector('button')?.getAttribute('aria-expanded')).toBe('true');

    click();
    expect(details.textContent.trim()).toBe('');
  });

  it.each([
    ['names the ingredients that are not complete', { unknown: ['milk' as const], unknown_ingredient_ids: ['i2'] }, lines, 'Not everything is known about: Stock.'],
    ['says that there are no ingredients', { unknown: ['milk' as const] }, [], 'This recipe has no ingredients yet.'],
    ['says that they could not be loaded', { unknown: ['milk' as const] }, lines, 'The allergens could not be loaded.'],
  ])('%s', (_, allergens, ingredients, text) => {
    const { element } = open(allergens, ingredients);
    expect(element.textContent).toContain('Allergens incomplete.');
    expect(element.textContent).toContain(text);
    expect(element.textContent).not.toContain('No allergens recorded');
  });

  it('promises nothing when there are none', () => {
    const { element } = open({});
    expect(element.textContent).toContain('No allergens recorded');
    expect(element.textContent).toContain('Always check the label');
    expect(element.textContent).not.toMatch(/free from|incomplete/i);
  });
});
