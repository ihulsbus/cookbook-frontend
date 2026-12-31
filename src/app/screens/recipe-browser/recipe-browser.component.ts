import { Component, computed, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectButtonModule } from 'primeng/selectbutton';
import { catchError, forkJoin, map, Observable, of, scan, startWith, switchMap } from 'rxjs';
import { FilteringSidebarComponent, RecipeFilter } from '../../components/filtering-sidebar/filtering-sidebar.component';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { RecipeCreateComponent } from '../../components/recipe-create/recipe-create.component';
import { RecipesGridComponent } from '../../components/recipe-grid/recipe-grid.component';
import { apiErrorMessage, isNotFound } from '../../lib/api-error';
import { Allergen, BffService, CategoryService, RecipeCardPage, TagService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { countText } from '../../lib/count-text';

const PAGE_SIZE = 24;

const SCOPES = [
  { value: 'mine', label: 'Mine', empty: 'You have no recipes yet.' },
  { value: 'shared', label: 'Shared with me', empty: 'Nobody has shared a recipe with you yet.' },
  { value: 'all', label: 'All I can see', empty: 'No recipes yet. Add your first one.' },
] as const;
type Scope = (typeof SCOPES)[number]['value'];

interface Result {
  page?: RecipeCardPage;
  error?: string;
  loading?: boolean;
  /** The part of the filter that was deleted, or merged into another one. */
  gone?: 'tag' | 'category';
}

/** Browses recipes. The scope, filter and page live in the URL, so a reload or the back button keeps them. */
@Component({
  selector: 'app-recipe-browser',
  templateUrl: './recipe-browser.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, FilteringSidebarComponent, FormsModule, LoadErrorComponent, MessageModule, PaginatorModule, RecipeCreateComponent, RecipesGridComponent, SelectButtonModule],
})
export class RecipeBrowserComponent {
  private readonly bff = inject(BffService);
  private readonly tagService = inject(TagService);
  private readonly categoryService = inject(CategoryService);
  private readonly memberships = inject(AuthService).memberships;
  private readonly router = inject(Router);

  // Query parameters
  readonly scope = input('all', { transform: (value: string | undefined): Scope => SCOPES.find(scope => scope.value === value)?.value ?? 'all' });
  readonly q = input<string>();
  readonly category = input<string>();
  readonly tag = input<string>();
  /** Allergens, separated by commas. The backend refuses unknown ones, because ignoring them would show too much. */
  readonly without = input<string>();
  readonly includeUnknown = input(false, { transform: (value: string | undefined) => value === 'true' });
  readonly page = input(1, { transform: (value: string | undefined) => Math.max(1, Math.trunc(Number(value)) || 1) });

  protected readonly scopes = [...SCOPES];
  protected readonly pageSize = PAGE_SIZE;
  protected readonly filter = computed<RecipeFilter>(() => {
    const without = this.without();
    return {
      q: this.q(),
      category: this.category(),
      tag: this.tag(),
      without: without ? (without.split(',') as Allergen[]) : undefined,
      includeUnknown: !!without && this.includeUnknown(),
    };
  });

  protected readonly filtered = computed(() => Object.values(this.filter()).some(Boolean));
  protected readonly emptyText = computed(() => {
    const { gone, page } = this.result();
    if (gone) {
      return `This ${gone} no longer exists.`;
    }
    const hidden = page?.hidden_unknown;
    return this.noRecipes() + (hidden ? ` ${hidden} ${hidden === 1 ? 'recipe is' : 'recipes are'} hidden, because the allergens are unknown.` : '');
  });
  private readonly noRecipes = computed(() =>
    (!this.filtered() && this.page() === 1 && SCOPES.find(({ value }) => value === this.scope())?.empty) || 'No recipes found.');

  protected readonly attempt = signal(0);

  private readonly query = computed(() => ({ ...this.filter(), scope: this.scope(), page: this.page(), memberships: this.memberships(), attempt: this.attempt() }));
  protected readonly result = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ scope, page, q, category, tag, without, includeUnknown }): Observable<Result> =>
        this.bff.browseRecipeCards(page, PAGE_SIZE, scope, q, category, tag, without?.join(','), includeUnknown || undefined).pipe(
          switchMap(page => (page.data.length ? of({ page }) : this.findGone(tag, category).pipe(map(gone => ({ page, gone }))))),
          catchError(error => of({ error: apiErrorMessage(error, 'The recipes could not be loaded.') })),
          startWith({ loading: true }),
        ),
      ),
      // The old recipes stay while loading, so that the page does not flicker.
      scan((shown, next) => (next.loading ? { page: shown.page, loading: true } : next)),
    ),
    { initialValue: {} as Result },
  );
  /** Read out after a search. */
  protected readonly found = computed(() => {
    const { page, loading } = this.result();
    return page && !loading ? countText(page.pagination?.total ?? 0, 'recipe') : '';
  });

  /** Which of these does not exist, as in an old link. */
  private findGone(tag: string | undefined, category: string | undefined): Observable<Result['gone']> {
    // The list of recipes is fine without knowing this.
    const isGone = (request: Observable<unknown>) => request.pipe(map(() => false), catchError(error => of(isNotFound(error))));
    return forkJoin([tag ? isGone(this.tagService.getTag(tag)) : of(false), category ? isGone(this.categoryService.getCategory(category)) : of(false)]).pipe(
      map(([noTag, noCategory]) => {
        if (noTag) {
          return 'tag';
        }
        return noCategory ? 'category' : undefined;
      }),
    );
  }

  protected applyScope(scope: Scope): void {
    void this.router.navigate(['/app/recipes'], { queryParams: { scope: scope === 'all' ? null : scope, page: null }, queryParamsHandling: 'merge' });
  }

  protected applyFilter(filter: RecipeFilter): void {
    // A new filter starts at the first page.
    void this.router.navigate(['/app/recipes'], {
      queryParams: {
        q: filter.q || null, category: filter.category || null, tag: filter.tag || null, page: null,
        without: filter.without?.join(',') || null,
        includeUnknown: (filter.without?.length && filter.includeUnknown) || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected clearFilters({ target }: MouseEvent): void {
    (target as Element).closest('main')?.focus({ preventScroll: true }); // the button goes away
    this.applyFilter({});
  }

  protected goToPage({ page = 0 }: PaginatorState): void {
    void this.router.navigate(['/app/recipes'], { queryParams: { page: page + 1 }, queryParamsHandling: 'merge' });
  }
}
