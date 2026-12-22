import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService } from '../../lib/api-client';

@Component({
  selector: 'app-recipe-create',
  templateUrl: './recipe-create.component.html',
  imports: [ButtonModule, DialogModule, FormsModule, InputNumberModule, InputTextModule, TextareaModule],
})
export class RecipeCreateComponent {
  private readonly bff = inject(BffService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  protected visible = false;
  protected readonly saving = signal(false);
  protected recipe = emptyRecipe();

  protected open(): void {
    this.recipe = emptyRecipe();
    this.visible = true;
  }

  protected create(): void {
    this.saving.set(true);
    this.bff.createFullRecipe(this.recipe).subscribe({
      next: ({ recipe_id }) => {
        this.messages.add({ severity: 'success', summary: 'Success', detail: 'Recipe created' });
        this.router.navigate(['/app/recipes', recipe_id, 'edit']);
      },
      error: error => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: 'Error', detail: apiErrorMessage(error, 'The recipe could not be created') });
      },
    });
  }
}

function emptyRecipe() {
  return { name: '', description: '', serving_count: 2 };
}
