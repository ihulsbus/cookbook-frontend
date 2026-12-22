import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarouselModule, CarouselResponsiveOptions } from 'primeng/carousel';
import { SkeletonModule } from 'primeng/skeleton';
import { RecipeCard } from '../../lib/api-client';
import { ImageFallbackDirective } from '../../lib/image-fallback.directive';

@Component({
  selector: 'app-latest-recipes',
  templateUrl: './latest-recipes.component.html',
  imports: [CarouselModule, ImageFallbackDirective, RouterLink, SkeletonModule],
})
export class LatestRecipesComponent {
  /** Undefined while loading. */
  readonly recipes = input<RecipeCard[]>();

  protected readonly responsiveOptions: CarouselResponsiveOptions[] = [
    { breakpoint: '1024px', numVisible: 2, numScroll: 2 },
    { breakpoint: '640px', numVisible: 1, numScroll: 1 },
  ];
}
