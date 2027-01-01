import { Component, computed, effect, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { IngredientListComponent } from '../../components/ingredient-list/ingredient-list.component';
import { KeepAwakeComponent } from '../../components/keep-awake/keep-awake.component';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { RecipeAllergensComponent } from '../../components/recipe-allergens/recipe-allergens.component';
import { RecipeDeleteComponent } from '../../components/recipe-delete/recipe-delete.component';
import { RecipePhotoComponent } from '../../components/recipe-photo/recipe-photo.component';
import { RecipeShareComponent } from '../../components/recipe-share/recipe-share.component';
import { RecipeSourceComponent } from '../../components/recipe-source/recipe-source.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService, FullRecipe } from '../../lib/api-client';
import { servingsText } from '../../lib/count-text';
import { difficultyName } from '../../lib/difficulty';
import { Scale, servingsLimit } from '../../lib/ingredient-sections';
import { PagePositionService, RETURN, STAY } from '../../lib/page-position.service';
import { pageTitle } from '../../lib/page-title';

interface Result {
  recipe?: FullRecipe;
  error?: string;
}

@Component({
  selector: 'app-recipe-detail',
  templateUrl: './recipe-detail.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, ChipModule, IngredientListComponent, KeepAwakeComponent, LoadErrorComponent, MessageModule, RecipeAllergensComponent, RecipeDeleteComponent, RecipePhotoComponent, RecipeShareComponent, RecipeSourceComponent, RouterLink, SkeletonModule, TagModule],
})
export class RecipeDetailComponent {
  private readonly bff = inject(BffService);
  private readonly title = inject(Title);
  private readonly router = inject(Router);

  protected readonly previousPlace = inject(PagePositionService).placeBeforeRecipe();
  protected readonly returnState = RETURN;
  protected readonly difficultyName = difficultyName;
  protected readonly servingsText = servingsText;

  /** Route parameter. */
  readonly id = input.required<string>();
  /** Query parameter: how many servings to show the recipe for. */
  readonly servings = input<string>();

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

  // Old recipes can have 0 servings, which nothing can be scaled from.
  private readonly ownServings = computed(() => Math.max(this.result().recipe?.serving_count ?? 1, 1));
  protected readonly limit = computed(() => servingsLimit(this.result().recipe?.ingredients ?? [], this.ownServings()));
  protected readonly scale = computed((): Scale => {
    const from = this.ownServings();
    return { from, to: parseServings(this.servings(), this.limit().servings) ?? from };
  });

  constructor() {
    effect(() => {
      const recipe = this.result().recipe;
      if (recipe) {
        this.title.setTitle(pageTitle(recipe.name));
      }
    });
  }

  /** Keeps the choice in the address only, so that a reload or a shared link shows the same amounts. */
  protected setServings(servings: number): void {
    this.router.navigate([], {
      queryParams: { servings: servings === this.scale().from ? null : servings },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      state: STAY,
    });
  }
}

/** A whole number of at least `lowest`, or nothing for anything else that someone puts in the address. */
function parseServings(text: string | undefined, lowest: number): number | undefined {
  const servings = /^\d+$/.test(text ?? '') ? Number(text) : 0;
  return servings >= lowest && Number.isSafeInteger(servings) ? servings : undefined;
}
