import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Allergen, RecipeAllergens, RecipeCard } from '../../lib/api-client';
import { RecipesGridComponent } from './recipe-grid.component';

describe('RecipesGridComponent', () => {
  const allergens: RecipeAllergens = { recipe_id: 'r1', contains: [], unknown: [], unknown_ingredient_ids: [] };

  function text(card: Partial<RecipeCard>, without?: Allergen[]): string {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(RecipesGridComponent);
    fixture.componentRef.setInput('recipes', [{ id: 'r1', name: 'Soup', tags: [], owner_display_name: 'Alice', shared: false, allergens, ...card }]);
    fixture.componentRef.setInput('without', without);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('names the owner', () => {
    const card = text({});
    expect(card).toContain('Alice');
    expect(card).not.toContain('Shared');
  });

  it('says who shared a recipe', () => {
    expect(text({ shared: true })).toContain('Shared by Alice');
  });

  it('says that a recipe is shared when the name of the owner is unknown', () => {
    expect(text({ shared: true, owner_display_name: '' })).toContain('Shared with you');
  });

  it('names the allergens, and says when some are unknown', () => {
    const contains = [{ allergen: 'gluten' as const, optional_only: false, ingredient_ids: ['i1'] }, { allergen: 'nuts' as const, optional_only: true, ingredient_ids: ['i2'] }];
    const card = text({ allergens: { ...allergens, contains, unknown: ['milk', 'eggs'] } }, ['milk', 'fish']);
    expect(card).toContain('Contains Gluten.');
    expect(card).toContain('Contains Nuts (optional).');
    expect(card).toContain('Allergens incomplete');
    expect(card).toContain('Milk unknown');
  });

  it('promises nothing when there are none', () => {
    const card = text({}, ['milk']);
    expect(card).toContain('No allergens recorded');
    expect(card).not.toContain('incomplete');
    expect(card).not.toMatch(/free from|unknown/i);
  });
});
