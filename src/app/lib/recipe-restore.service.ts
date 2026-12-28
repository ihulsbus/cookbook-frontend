import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, retry, switchMap } from 'rxjs';
import { BffService, RecipeService } from './api-client';

/** Takes recipes out of the trash. */
@Injectable({ providedIn: 'root' })
export class RecipeRestoreService {
  private readonly recipes = inject(RecipeService);
  private readonly bff = inject(BffService);

  /**
   * Restores a recipe, and emits once it can be opened: the services with its
   * ingredients and steps hear about it up to a few seconds later.
   */
  restore(id: string): Observable<void> {
    return this.recipes.restoreRecipe(id).pipe(
      switchMap(() =>
        this.bff.getFullRecipe(id).pipe(
          retry({ count: 6, delay: 1000 }),
          catchError(() => of(null)), // it is restored all the same
        ),
      ),
      map(() => undefined),
    );
  }
}
