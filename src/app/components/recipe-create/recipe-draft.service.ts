import { Injectable } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { descriptionValidators, notBlank } from '../../lib/form-validators';

/** What was typed for a new recipe. Stays until the recipe is created, also after closing the dialog or leaving the page. */
@Injectable({ providedIn: 'root' })
export class RecipeDraftService {
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: notBlank }),
    description: new FormControl('', { nonNullable: true, validators: descriptionValidators }),
    servings: new FormControl<number | null>(2, [Validators.required, Validators.min(1)]),
  });

  clear(): void {
    this.form.reset({ servings: 2 });
  }
}
