import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MessageModule } from 'primeng/message';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { FilteringSidebarComponent, RecipeFilter } from '../../components/filtering-sidebar/filtering-sidebar.component';
import { RecipeCreateComponent } from '../../components/recipe-create/recipe-create.component';
import { RecipesGridComponent } from '../../components/recipe-grid/recipe-grid.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService, RecipeCardPage } from '../../lib/api-client';

const PAGE_SIZE = 24;

interface Result {
  page?: RecipeCardPage;
  error?: string;
}

/** Browses recipes. The filter and page live in the URL, so a reload or the back button keeps them. */
@Component({
  selector: 'app-recipe-browser',
  templateUrl: './recipe-browser.component.html',
  imports: [FilteringSidebarComponent, MessageModule, PaginatorModule, RecipeCreateComponent, RecipesGridComponent],
})
export class RecipeBrowserComponent {
  private readonly bff = inject(BffService);
  private readonly router = inject(Router);

  // Query parameters
  readonly q = input<string>();
  readonly category = input<string>();
  readonly tag = input<string>();
  readonly page = input(1, { transform: (value: string | undefined) => Math.max(1, Math.trunc(Number(value)) || 1) });

  protected readonly pageSize = PAGE_SIZE;
  protected readonly filter = computed<RecipeFilter>(() => ({ q: this.q(), category: this.category(), tag: this.tag() }));

  private readonly query = computed(() => ({ ...this.filter(), page: this.page() }));
  protected readonly result = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ page, q, category, tag }): Observable<Result> =>
        this.bff.browseRecipeCards(page, PAGE_SIZE, undefined, q, category, tag).pipe(
          map(page => ({ page })),
          catchError(error => of({ error: apiErrorMessage(error, 'The recipes could not be loaded.') })),
          startWith({}),
        ),
      ),
    ),
    { initialValue: {} as Result },
  );

  protected applyFilter(filter: RecipeFilter): void {
    // Without a page: a new filter starts at the first one.
    this.router.navigate(['/app/recipes'], {
      queryParams: { q: filter.q || null, category: filter.category || null, tag: filter.tag || null },
      replaceUrl: true,
    });
  }

  protected goToPage({ page = 0 }: PaginatorState): void {
    this.router.navigate(['/app/recipes'], { queryParams: { page: page + 1 }, queryParamsHandling: 'merge' });
  }
}
