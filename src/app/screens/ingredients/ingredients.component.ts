import { Component, computed, effect, inject, input, signal, untracked, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { catchError, concatMap, debounceTime, forkJoin, map, of, Subject, switchMap } from 'rxjs';
import { AllergenEditorComponent } from '../../components/allergen-editor/allergen-editor.component';
import { CreateIngredientComponent } from '../../components/create-ingredient/create-ingredient.component';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { apiErrorMessage } from '../../lib/api-error';
import { Ingredient, IngredientService, PaginatedIngredientResponse } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { countText } from '../../lib/count-text';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { FirstErrorService } from '../../lib/first-error.service';
import { notBlank } from '../../lib/form-validators';
import { STAY } from '../../lib/page-position.service';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

/** The database keeps 4 decimals and 6 digits before them. */
const MIN_FACTOR = 0.0001;
const MAX_FACTOR = 999_999;

/** What an ingredient can lack, as in the address, and what to say when none does. */
const GAPS = { true: 'No missing values.', allergens: 'All allergens are known.' } as const;
type Gap = keyof typeof GAPS;

/** The shared catalog. Everyone can add to it, only admins can change or delete. */
@Component({
  selector: 'app-ingredients',
  templateUrl: './ingredients.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AllergenEditorComponent, ButtonModule, CreateIngredientComponent, DialogModule, FieldErrorDirective, FormsModule, IconFieldModule, InputIconModule, InputNumberModule, InputTextModule, LoadErrorComponent, ReactiveFormsModule, ReturnFocusDirective, RouterLink, SkeletonModule, TableModule, ToggleSwitchModule],
})
export class IngredientsComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly messages = inject(MessageService);
  private readonly firstError = inject(FirstErrorService);
  private readonly router = inject(Router);

  protected readonly isAdmin = inject(AuthService).isAdmin;

  /** Query parameter: to show only the ingredients that recipes cannot convert ("true"), or with unknown allergens. */
  readonly missing = input(undefined, { transform: (value: string | undefined) => (value && value in GAPS ? (value as Gap) : undefined) });
  protected readonly gap = computed(() => (this.isAdmin() ? this.missing() : undefined));
  protected readonly emptyText = computed(() => {
    const gap = this.gap();
    return gap ? GAPS[gap] : 'No ingredients found.';
  });

  /** The current page. */
  protected readonly ingredients = signal<Ingredient[] | undefined>(undefined);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  /** Read out after a search. */
  protected readonly found = computed(() => (this.loading() || this.loadError() ? '' : countText(this.total(), 'ingredient')));
  protected readonly first = signal(0);
  protected readonly rows = signal(25);
  protected readonly searchText = new Subject<string>();
  private query = '';
  private readonly requests = new Subject<void>();

  protected selected: Ingredient[] = [];
  /** Ingredients waiting for the user to confirm their deletion. */
  protected deleting: Ingredient[] = [];

  protected editing: Ingredient | null = null;
  private readonly allergenEditor = viewChild(AllergenEditorComponent);
  protected readonly saving = signal(false);
  protected readonly maxFactor = MAX_FACTOR;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: notBlank }),
    density: new FormControl<number | null>(null, Validators.min(MIN_FACTOR)),
    gramsPerPiece: new FormControl<number | null>(null, Validators.min(MIN_FACTOR)),
  });

  constructor() {
    this.searchText.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(text => {
      this.query = text.trim();
      this.first.set(0);
      this.load();
    });
    this.requests
      .pipe(
        switchMap(() =>
          this.ingredientService.getAllIngredient(this.first() / this.rows() + 1, this.rows(), undefined, this.query || undefined, this.gap()).pipe(
            catchError(error => {
              this.loadError.set(apiErrorMessage(error, 'The ingredients could not be loaded.'));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(page => this.show(page));
    effect(() => {
      this.gap();
      untracked(() => {
        this.first.set(0);
        this.load();
      });
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.requests.next();
  }

  private show(page: PaginatedIngredientResponse | null): void {
    const ingredients = page?.data ?? [];
    if (page && !ingredients.length && this.first() > 0) {
      // The last ingredient of the last page was deleted.
      this.first.set(this.first() - this.rows());
      this.load();
      return;
    }
    this.loading.set(false);
    this.ingredients.set(ingredients);
    this.total.set(page?.pagination?.total ?? 0);
  }

  protected goTo({ first, rows }: TableLazyLoadEvent): void {
    this.first.set(first ?? 0);
    this.rows.set(rows ?? this.rows());
    this.load();
  }

  /** Stays on the current address, because the admin area has this screen too. */
  protected showGap(gap: Gap | undefined): void {
    void this.router.navigate([], { queryParams: { missing: gap ?? null }, replaceUrl: true, state: STAY });
  }

  protected deletingNames(): string {
    return this.deleting.map(({ name }) => name).join(', ');
  }

  protected edit(ingredient: Ingredient): void {
    this.form.reset({
      name: ingredient.name,
      density: toNumber(ingredient.density_g_per_ml),
      gramsPerPiece: toNumber(ingredient.grams_per_piece),
    });
    this.editing = ingredient;
  }

  protected invalid({ invalid, touched }: AbstractControl): boolean {
    return invalid && touched;
  }

  protected save({ id }: Ingredient): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.firstError.focus();
      return;
    }
    const { name, density, gramsPerPiece } = this.form.getRawValue();
    const allergens = this.allergenEditor()?.changes() ?? [];
    this.saving.set(true);
    this.messages.clear();
    this.ingredientService.updateIngredient(id, { id, name: name.trim(), density_g_per_ml: toText(density), grams_per_piece: toText(gramsPerPiece) }).pipe(
      concatMap(ingredient =>
        allergens.length ? this.ingredientService.updateIngredientAllergens(id, { allergens }).pipe(map(() => ingredient)) : of(ingredient)),
    ).subscribe({
      next: ingredient => {
        this.saving.set(false);
        this.editing = null;
        this.messages.add({ severity: 'success', summary: 'Ingredient saved', detail: ingredient.name });
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: 'Not saved', detail: apiErrorMessage(error, 'The ingredient could not be saved.') });
      },
    });
  }

  protected delete(): void {
    const deletions = this.deleting.map(ingredient =>
      this.ingredientService.deleteIngredient(ingredient.id).pipe(
        map(() => null),
        catchError(error => of(`${ingredient.name}: ${apiErrorMessage(error, 'could not be deleted')}`)),
      ),
    );
    this.deleting = [];
    this.selected = [];
    this.messages.clear();

    // Reload only once every deletion is done.
    forkJoin(deletions).subscribe(results => {
      const failures = results.filter(failure => failure !== null);
      if (failures.length < results.length) {
        this.messages.add({ severity: 'success', summary: countText(results.length - failures.length, 'ingredient', 'deleted') });
      }
      for (const detail of failures) {
        this.messages.add({ severity: 'error', summary: 'Not deleted', detail });
      }
      this.load();
    });
  }
}

/** The API sends decimals as text, to keep them exact. */
function toNumber(value: string | null | undefined): number | null {
  return value ? Number(value) : null;
}

function toText(value: number | null): string | null {
  return value === null ? null : String(value);
}
