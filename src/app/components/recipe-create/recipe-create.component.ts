import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DescriptionHintComponent } from '../description-hint/description-hint.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService } from '../../lib/api-client';
import { descriptionValidators, notBlank, showsError } from '../../lib/form-validators';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

@Component({
  selector: 'app-recipe-create',
  templateUrl: './recipe-create.component.html',
  imports: [ButtonModule, DescriptionHintComponent, DialogModule, InputNumberModule, InputTextModule, ReactiveFormsModule, ReturnFocusDirective, TextareaModule],
})
export class RecipeCreateComponent {
  private readonly bff = inject(BffService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  protected visible = false;
  protected readonly saving = signal(false);
  protected readonly invalid = showsError;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: notBlank }),
    description: new FormControl('', { nonNullable: true, validators: descriptionValidators }),
    servings: new FormControl<number | null>(2, [Validators.required, Validators.min(1)]),
  });

  protected open(): void {
    this.form.reset({ servings: 2 });
    this.visible = true;
  }

  protected create(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, description, servings } = this.form.getRawValue();
    this.saving.set(true);
    this.bff.createFullRecipe({ name: name.trim(), description: description.trim(), serving_count: servings ?? undefined }).subscribe({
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
