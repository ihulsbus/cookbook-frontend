import { Component, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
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
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { FirstErrorService } from '../../lib/first-error.service';
import { showsError } from '../../lib/form-validators';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { RecipeDraftService } from './recipe-draft.service';

@Component({
  selector: 'app-recipe-create',
  templateUrl: './recipe-create.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DescriptionHintComponent, DialogModule, FieldErrorDirective, InputNumberModule, InputTextModule, ReactiveFormsModule, ReturnFocusDirective, TextareaModule],
})
export class RecipeCreateComponent {
  private readonly bff = inject(BffService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly draft = inject(RecipeDraftService);
  private readonly firstError = inject(FirstErrorService);

  readonly label = input('New');

  protected visible = false;
  protected readonly saving = signal(false);
  protected readonly invalid = showsError;
  protected readonly form = this.draft.form;

  protected open(): void {
    this.form.markAsUntouched();
    this.visible = true;
  }

  protected create(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.firstError.focus();
      return;
    }
    const { name, description, servings } = this.form.getRawValue();
    this.saving.set(true);
    this.messages.clear();
    this.bff.createFullRecipe({ name: name.trim(), description: description.trim(), serving_count: servings ?? undefined }).subscribe({
      next: ({ recipe_id }) => {
        this.draft.clear();
        this.messages.add({ severity: 'success', summary: 'Recipe created', detail: name.trim() });
        this.router.navigate(['/app/recipes', recipe_id, 'edit']);
      },
      error: error => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: 'Not created', detail: apiErrorMessage(error, 'The recipe could not be created.') });
      },
    });
  }
}
