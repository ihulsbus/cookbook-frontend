import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { allergenLabel } from '../../lib/allergens';
import { Allergen, RecipeAllergens, RecipeIngredientLine } from '../../lib/api-client';
import { AllergenIconComponent } from '../allergen-icon/allergen-icon.component';

/** Which allergens a recipe contains, and because of which ingredients. */
@Component({
  selector: 'app-recipe-allergens',
  templateUrl: './recipe-allergens.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AllergenIconComponent],
})
export class RecipeAllergensComponent {
  readonly allergens = input.required<RecipeAllergens>();
  readonly ingredients = input.required<RecipeIngredientLine[]>();

  /** The allergen of which the ingredients are shown. */
  protected readonly open = signal<Allergen | undefined>(undefined);
  protected readonly contained = computed(() =>
    this.allergens().contains.map(({ allergen, optional_only, ingredient_ids }) => ({
      allergen,
      label: allergenLabel(allergen),
      optional: optional_only,
      ingredients: this.names(ingredient_ids),
    })));
  protected readonly details = computed(() => this.contained().find(({ allergen }) => allergen === this.open()));

  /** Why allergens are unknown, or nothing when all are known. */
  protected readonly incomplete = computed(() => {
    const { unknown, unknown_ingredient_ids } = this.allergens();
    if (!unknown.length) {
      return '';
    }
    if (unknown_ingredient_ids.length) {
      return `Not everything is known about: ${this.names(unknown_ingredient_ids)}.`;
    }
    return this.ingredients().length ? 'The allergens could not be loaded.' : 'This recipe has no ingredients yet.';
  });

  protected toggle(allergen: Allergen): void {
    this.open.set(this.open() === allergen ? undefined : allergen);
  }

  private names(ids: string[]): string {
    return ids.map(id => this.ingredients().find(({ ingredient_id }) => ingredient_id === id)?.name || 'unknown ingredient').join(', ');
  }
}
