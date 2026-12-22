import { Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { apiErrorMessage } from '../../lib/api-error';
import { Ingredient, IngredientService } from '../../lib/api-client';

@Component({
  selector: 'app-create-ingredient',
  templateUrl: './create-ingredient.component.html',
  imports: [ButtonModule, DialogModule, FormsModule, InputTextModule],
})
export class CreateIngredientComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly messages = inject(MessageService);

  readonly label = input('New');
  readonly createdIngredient = output<Ingredient>();

  protected visible = false;
  protected name = '';

  protected open(): void {
    this.name = '';
    this.visible = true;
  }

  protected create(): void {
    this.ingredientService.createIngredient(false, { name: this.name.trim() } as Ingredient).subscribe({
      next: ingredient => {
        this.visible = false;
        this.messages.add({ severity: 'success', summary: 'Created ingredient', detail: ingredient.name });
        this.createdIngredient.emit(ingredient);
      },
      error: error => {
        this.messages.add({ severity: 'error', summary: 'Create failed', detail: apiErrorMessage(error, 'The ingredient could not be created') });
      },
    });
  }
}
