import { Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { IngredientListComponent } from '../../components/ingredient-list/ingredient-list.component';
import { RecipeDeleteComponent } from '../../components/recipe-delete/recipe-delete.component';
import { RecipeShareComponent } from '../../components/recipe-share/recipe-share.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService, FullRecipe } from '../../lib/api-client';
import { ImageFallbackDirective } from '../../lib/image-fallback.directive';

interface Result {
  recipe?: FullRecipe;
  error?: string;
}

@Component({
  selector: 'app-recipe-detail',
  templateUrl: './recipe-detail.component.html',
  imports: [ButtonModule, ChipModule, ImageFallbackDirective, IngredientListComponent, MessageModule, RecipeDeleteComponent, RecipeShareComponent, RouterLink, SkeletonModule, TagModule],
})
export class RecipeDetailComponent {
  private readonly bff = inject(BffService);

  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly result = toSignal(
    toObservable(this.id).pipe(
      switchMap((id): Observable<Result> =>
        this.bff.getFullRecipe(id).pipe(
          map(recipe => ({ recipe })),
          catchError(error => of({ error: apiErrorMessage(error, 'The recipe could not be loaded.') })),
          startWith({}),
        ),
      ),
    ),
    { initialValue: {} as Result },
  );
}
