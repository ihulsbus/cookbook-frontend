import { TestBed } from '@angular/core/testing';
import { RecipeIngredientLine } from '../../lib/api-client';
import { IngredientListComponent } from './ingredient-list.component';

describe('IngredientListComponent', () => {
  function text(ingredients: RecipeIngredientLine[], selector: string): string[] {
    const fixture = TestBed.createComponent(IngredientListComponent);
    fixture.componentRef.setInput('ingredients', ingredients);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return [...element.querySelectorAll(selector)].map(({ textContent }) => textContent.replace(/\s+/g, ' ').trim());
  }

  it('shows the same ingredient in two sections, under their headings', () => {
    const butter: RecipeIngredientLine = { ingredient_id: 'i1', name: 'Butter', quantity: '50', unit_short_name: 'g' };
    const lines = [butter, { ...butter, quantity: '100', section: 'For the topping' }, { ingredient_id: 'i2', name: 'Icing sugar', note: 'for dusting', quantity: '0' }];

    expect(text(lines, 'h3, li')).toEqual(['Butter 50 g', 'Icing sugar for dusting', 'For the topping', 'Butter 100 g']);
  });

  it('says when there are no ingredients', () => {
    expect(text([], 'p')).toEqual(['No ingredients yet.']);
  });
});
