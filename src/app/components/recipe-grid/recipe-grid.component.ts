import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { RecipeCard } from '../../lib/api-client';
import { ImageFallbackDirective } from '../../lib/image-fallback.directive';

@Component({
  selector: 'app-recipe-grid',
  templateUrl: './recipe-grid.component.html',
  imports: [ImageFallbackDirective, RouterLink, SkeletonModule, TagModule],
})
export class RecipesGridComponent {
  /** Undefined while loading. */
  readonly recipes = input<RecipeCard[]>();

  protected readonly placeholders = Array.from({ length: 8 }, (_, i) => i);
}
