import { Component, computed, inject, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { apiErrorMessage } from '../../lib/api-error';
import { Ingredient, IngredientService } from '../../lib/api-client';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { notBlank } from '../../lib/form-validators';
import { SimilarIngredients, similarIngredients } from '../../lib/ingredient-conflict';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

@Component({
  selector: 'app-create-ingredient',
  templateUrl: './create-ingredient.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DialogModule, FieldErrorDirective, InputTextModule, ReactiveFormsModule, ReturnFocusDirective],
})
export class CreateIngredientComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly messages = inject(MessageService);

  readonly createdIngredient = output<Ingredient>();

  protected visible = false;
  protected readonly saving = signal(false);
  protected readonly name = new FormControl('', { nonNullable: true, validators: notBlank });
  protected readonly similar = signal<SimilarIngredients | null>(null);
  protected readonly similarNames = computed(() => this.similar()?.candidates.map(({ name }) => name).join(', '));

  protected open(): void {
    this.name.reset();
    this.similar.set(null);
    this.visible = true;
  }

  protected create(): void {
    const similar = this.similar();
    if (this.saving() || this.name.invalid || similar?.exact) {
      return;
    }
    this.saving.set(true);
    this.messages.clear();
    this.ingredientService.createIngredient(similar !== null, { name: this.name.value.trim() } as Ingredient).subscribe({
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
