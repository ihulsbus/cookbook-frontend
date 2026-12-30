import { Component, computed, inject, output, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { AutoComplete, AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../lib/api-error';
import { Ingredient, IngredientService } from '../../lib/api-client';
import { CLOSE_AT_ONCE } from '../../lib/close-at-once';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { notBlank } from '../../lib/form-validators';
import { SimilarIngredients, similarIngredients } from '../../lib/ingredient-conflict';
import { DENSITY_VOLUME, gramsPer, weightPerOne, weightValidator } from '../../lib/ingredient-weights';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

/** The largest weight the fields accept, for 1 ml or 1 piece. */
const MAX_GRAMS = 999_999;

@Component({
  selector: 'app-create-ingredient',
  templateUrl: './create-ingredient.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AutoCompleteModule, ButtonModule, DialogModule, FieldErrorDirective, InputNumberModule, InputTextModule, ReactiveFormsModule, ReturnFocusDirective],
})
export class CreateIngredientComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly messages = inject(MessageService);

  readonly createdIngredient = output<Ingredient>();

  protected visible = false;
  protected readonly saving = signal(false);
  protected readonly maxGrams = MAX_GRAMS;
  protected readonly densityVolume = DENSITY_VOLUME;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: notBlank }),
    /** Grams per 100 ml, which is easier to measure than what the API stores. */
    density: new FormControl<number | null>(null, weightValidator(DENSITY_VOLUME)),
    gramsPerPiece: new FormControl<number | null>(null, weightValidator()),
  });
  protected readonly similar = signal<SimilarIngredients | null>(null);
  protected readonly similarNames = computed(() => this.similar()?.candidates.map(({ name }) => name).join(', '));

  /** Only fills the two weights, so it is not part of what is saved. */
  protected readonly source = new FormControl<Ingredient | null>(null);
  protected readonly closeAtOnce = CLOSE_AT_ONCE;
  /** Null until something was searched: PrimeNG 22 takes an empty list for the result of the search. */
  protected readonly sources = signal<Ingredient[] | null>(null);
  protected readonly searches = new Subject<string>();
  protected readonly searchFailed = signal(false);
  protected readonly copyMessage = signal('');
  private readonly autocomplete = viewChild(AutoComplete);

  constructor() {
    this.searches
      .pipe(
        switchMap(text => this.ingredientService.suggestIngredient(text.trim()).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe(found => {
        this.searchFailed.set(found === null);
        this.sources.set(found);
        if (found === null) {
          this.autocomplete()?.hide();
        }
      });
  }

  protected open(): void {
    this.form.reset();
    this.source.reset();
    this.sources.set(null);
    this.searchFailed.set(false);
    this.copyMessage.set('');
    this.similar.set(null);
    this.visible = true;
  }

  protected invalid({ invalid, touched }: AbstractControl): boolean {
    return invalid && touched;
  }

  /** Copies the weights once. What the other ingredient does not have stays as it is. */
  protected copy({ name, density_g_per_ml, grams_per_piece }: Ingredient): void {
    const density = gramsPer(density_g_per_ml, DENSITY_VOLUME);
    const gramsPerPiece = gramsPer(grams_per_piece);
    this.form.patchValue({ ...(density && { density }), ...(gramsPerPiece && { gramsPerPiece }) });
    this.copyMessage.set(density || gramsPerPiece ? `Copied from ${name}.` : `${name} has no weights to copy.`);
  }

  protected create(): void {
    const similar = this.similar();
    if (this.saving() || similar?.exact) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, density, gramsPerPiece } = this.form.getRawValue();
    const ingredient = {
      name: name.trim(),
      density_g_per_ml: weightPerOne(density, DENSITY_VOLUME),
      grams_per_piece: weightPerOne(gramsPerPiece),
    } as Ingredient;
    this.saving.set(true);
    this.messages.clear();
    this.ingredientService.createIngredient(similar !== null, ingredient).subscribe({
      next: ingredient => {
        this.saving.set(false);
        this.visible = false;
        this.messages.add({ severity: 'success', summary: 'Ingredient created', detail: ingredient.name });
        this.createdIngredient.emit(ingredient);
      },
      error: error => {
        this.saving.set(false);
        const similar = similarIngredients(error);
        this.similar.set(similar);
        if (!similar) {
          this.messages.add({ severity: 'error', summary: 'Not created', detail: apiErrorMessage(error, 'The ingredient could not be created.') });
        }
      },
    });
  }
}
