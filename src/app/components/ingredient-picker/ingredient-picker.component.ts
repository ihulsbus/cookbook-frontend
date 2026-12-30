import { ChangeDetectionStrategy, Component, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { AutoComplete, AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { catchError, map, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../lib/api-error';
import { Ingredient, IngredientService } from '../../lib/api-client';
import { CLOSE_AT_ONCE } from '../../lib/close-at-once';
import { SimilarIngredients, similarIngredients } from '../../lib/ingredient-conflict';

export type PickedIngredient = Pick<Ingredient, 'id' | 'name'>;

/** An entry of the list that creates an ingredient. Its name is what the list shows and screen readers say. */
interface CreateOption {
  id: null;
  name: string;
  newName: string;
}
type Option = PickedIngredient | CreateOption;

/** Finds an ingredient while typing, or creates it when it does not exist yet. */
@Component({
  selector: 'app-ingredient-picker',
  templateUrl: './ingredient-picker.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AutoCompleteModule, ButtonModule, ReactiveFormsModule],
})
export class IngredientPickerComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly messages = inject(MessageService);

  readonly control = input.required<FormControl<PickedIngredient | null>>();
  readonly inputId = input.required<string>();
  readonly labelId = input.required<string>();

  private readonly autocomplete = viewChild.required(AutoComplete);

  protected readonly closeAtOnce = CLOSE_AT_ONCE;
  /** Null, and not empty, while nothing was found yet: PrimeNG 22 takes an empty list for the result of the search. */
  protected readonly options = signal<Option[] | null>(null);
  protected readonly searchFailed = signal(false);
  protected readonly similar = signal<SimilarIngredients | null>(null);
  /** The name that was too similar to create without asking. */
  protected readonly newName = signal('');
  protected readonly searches = new Subject<string>();

  constructor() {
    this.searches
      .pipe(
        map(text => text.trim()),
        switchMap(name =>
          this.ingredientService.suggestIngredient(name).pipe(
            map(found => ({ name, found: found ?? [], failed: false })),
            catchError(() => of({ name, found: [], failed: true })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ name, found, failed }) => {
        const known = found.some(ingredient => ingredient.name.toLowerCase() === name.toLowerCase());
        this.searchFailed.set(failed);
        this.options.set(known || failed ? found : [...found, { id: null, name: `Create "${name}"`, newName: name }]);
        if (failed) {
          this.autocomplete().hide();
        }
      });
  }

  /** What was picked before no longer matches the text. */
  protected typing(): void {
    this.similar.set(null);
    // Would still create the name as it was a moment ago.
    const options = this.autocomplete().overlayVisible() ? this.options()?.filter(({ id }) => id !== null) : null;
    this.options.set(options?.length ? options : null);
    // Empties the value, but leaves the text in the field.
    this.control().setValue(null, { emitModelToViewChange: false });
  }

  protected select(option: Option): void {
    if (option.id === null) {
      this.control().setValue(null);
      this.create(option.newName, false);
    }
  }

  protected pick({ id, name }: PickedIngredient): void {
    this.similar.set(null);
    this.control().setValue({ id, name });
  }

  protected create(name: string, force: boolean): void {
    this.similar.set(null);
    this.messages.clear();
    this.ingredientService.createIngredient(force, { name } as Ingredient).subscribe({
      next: ingredient => {
        this.pick(ingredient);
        this.messages.add({ severity: 'success', summary: 'Ingredient created', detail: ingredient.name });
      },
      error: error => {
        const similar = similarIngredients(error);
        this.newName.set(name);
        this.control().markAsUntouched(); // the question below the field says enough
        this.similar.set(similar);
        if (!similar) {
          this.messages.add({ severity: 'error', summary: 'Not created', detail: apiErrorMessage(error, 'The ingredient could not be created.') });
        }
      },
    });
  }
}
