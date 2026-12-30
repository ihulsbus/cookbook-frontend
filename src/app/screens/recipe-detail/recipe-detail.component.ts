import { Component, computed, effect, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { IngredientListComponent } from '../../components/ingredient-list/ingredient-list.component';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { RecipeDeleteComponent } from '../../components/recipe-delete/recipe-delete.component';
import { RecipePhotoComponent } from '../../components/recipe-photo/recipe-photo.component';
import { RecipeShareComponent } from '../../components/recipe-share/recipe-share.component';
import { RecipeSourceComponent } from '../../components/recipe-source/recipe-source.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService, FullRecipe } from '../../lib/api-client';
import { difficultyName } from '../../lib/difficulty';
import { PagePositionService, RETURN } from '../../lib/page-position.service';
import { pageTitle } from '../../lib/page-title';

interface Result {
  recipe?: FullRecipe;
  error?: string;
}

@Component({
  selector: 'app-recipe-detail',
  templateUrl: './recipe-detail.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, ChipModule, IngredientListComponent, LoadErrorComponent, MessageModule, RecipeDeleteComponent, RecipePhotoComponent, RecipeShareComponent, RecipeSourceComponent, RouterLink, SkeletonModule, TagModule],
})
export class RecipeDetailComponent {
  private readonly bff = inject(BffService);
  private readonly title = inject(Title);

  protected readonly previousPlace = inject(PagePositionService).placeBeforeRecipe();
  protected readonly returnState = RETURN;
  protected readonly difficultyName = difficultyName;

  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly attempt = signal(0);
  private readonly request = computed(() => ({ id: this.id(), attempt: this.attempt() }));
  protected readonly result = toSignal(
    toObservable(this.request).pipe(
      switchMap(({ id }): Observable<Result> =>
        this.bff.getFullRecipe(id).pipe(
          map(recipe => ({ recipe })),
          catchError(error => of({ error: apiErrorMessage(error, 'The recipe could not be loaded.') })),
          startWith({}),
        ),
      ),
    ),
    { initialValue: {} as Result },
  );

  constructor() {
    effect(() => {
      const recipe = this.result().recipe;
      if (recipe) {
        this.title.setTitle(pageTitle(recipe.name));
      }
    });
  }
}
