import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { RecipeCard } from '../../lib/api-client';
import { RecipePhotoComponent } from '../recipe-photo/recipe-photo.component';

@Component({
  selector: 'app-recipe-grid',
  templateUrl: './recipe-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RecipePhotoComponent, RouterLink, SkeletonModule, TagModule],
})
export class RecipesGridComponent {
  /** Undefined while loading. */
  readonly recipes = input<RecipeCard[]>();

  /** Shown when there are none, above the content of this component: what to do next. */
  readonly emptyText = input('No recipes found.');

  /** How many cards to suggest while loading. */
  readonly placeholderCount = input(8);

  protected readonly placeholders = computed(() => Array.from({ length: this.placeholderCount() }, (_, i) => i));
}
