import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { allergenLabel } from '../../lib/allergens';
import { Allergen, RecipeCard } from '../../lib/api-client';
import { AllergenIconComponent } from '../allergen-icon/allergen-icon.component';
import { RecipePhotoComponent } from '../recipe-photo/recipe-photo.component';

@Component({
  selector: 'app-recipe-grid',
  templateUrl: './recipe-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AllergenIconComponent, RecipePhotoComponent, RouterLink, SkeletonModule, TagModule, TooltipModule],
})
export class RecipesGridComponent {
  /** Undefined while loading. */
  readonly recipes = input<RecipeCard[]>();

  /** Shown when there are none, above the content of this component: what to do next. */
  readonly emptyText = input('No recipes found.');

  /** The allergens that someone is avoiding. Cards say when one of these is unknown. */
  readonly without = input<Allergen[]>();

  /** How many cards to suggest while loading. */
  readonly placeholderCount = input(8);

  protected readonly placeholders = computed(() => Array.from({ length: this.placeholderCount() }, (_, i) => i));

  protected readonly allergenLabel = allergenLabel;

  /** For example "Milk, Nuts unknown". */
  protected unproven({ allergens }: RecipeCard): string {
    const unknown = (this.without() ?? []).filter(allergen => allergens.unknown.includes(allergen));
    return unknown.length ? `${unknown.map(allergenLabel).join(', ')} unknown` : '';
  }
}
