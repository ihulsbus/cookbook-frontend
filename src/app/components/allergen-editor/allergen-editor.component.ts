import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SkeletonModule } from 'primeng/skeleton';
import { allergenLabel } from '../../lib/allergens';
import { AllergenState, IngredientAllergen, IngredientService } from '../../lib/api-client';
import { apiErrorMessage } from '../../lib/api-error';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { AllergenIconComponent } from '../allergen-icon/allergen-icon.component';
import { LoadErrorComponent } from '../load-error/load-error.component';

const STATES: { value: AllergenState; label: string }[] = [
  { value: 'contains', label: 'Contains' },
  { value: 'free', label: 'Free from' },
  { value: 'unknown', label: 'Unknown' },
];

/** Lets an admin choose the state of each allergen of an ingredient. The form around it saves them. */
@Component({
  selector: 'app-allergen-editor',
  templateUrl: './allergen-editor.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AllergenIconComponent, ButtonModule, DialogModule, FormsModule, LoadErrorComponent, ReturnFocusDirective, SelectButtonModule, SkeletonModule],
})
export class AllergenEditorComponent {
  private readonly ingredientService = inject(IngredientService);

  readonly ingredientId = input.required<string>();

  protected readonly states = STATES;
  protected readonly label = allergenLabel;
  /** Undefined until they are loaded. */
  protected readonly allergens = signal<IngredientAllergen[] | undefined>(undefined);
  private saved: IngredientAllergen[] = [];
  protected readonly loadError = signal('');
  protected readonly unknown = computed(() => (this.allergens() ?? []).filter(({ state }) => state === 'unknown').map(({ allergen }) => allergenLabel(allergen)));
  protected readonly confirming = signal(false);

  private readonly attempt = signal(0);

  constructor() {
    effect(onCleanup => {
      this.attempt();
      const loading = this.ingredientService.getIngredientAllergens(this.ingredientId()).subscribe({
        next: ({ allergens }) => {
          this.saved = allergens;
          this.allergens.set(allergens);
        },
        error: error => this.loadError.set(apiErrorMessage(error, 'The allergens could not be loaded.')),
      });
      onCleanup(() => loading.unsubscribe());
    });
  }

  /** What the user changed. */
  changes(): IngredientAllergen[] {
    return (this.allergens() ?? []).filter(({ state }, i) => state !== this.saved[i].state);
  }

  protected load(): void {
    this.loadError.set('');
    this.attempt.update(attempt => attempt + 1);
  }

  protected set(changed: IngredientAllergen, state: AllergenState): void {
    this.allergens.update(allergens => allergens?.map(item => (item.allergen === changed.allergen ? { ...item, state } : item)));
  }

  protected setRestToFree(): void {
    this.allergens.update(allergens => allergens?.map(item => (item.state === 'unknown' ? { ...item, state: 'free' } : item)));
    this.confirming.set(false);
  }
}
