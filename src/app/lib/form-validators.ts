import { AbstractControl, ValidationErrors, Validators } from '@angular/forms';

/** Like Validators.required, but does not accept only spaces. */
export function notBlank({ value }: AbstractControl<string | null>): ValidationErrors | null {
  return value?.trim() ? null : { required: true };
}

export const MAX_DESCRIPTION_LENGTH = 2000;

/** For the description of a recipe. */
export const descriptionValidators = [notBlank, Validators.maxLength(MAX_DESCRIPTION_LENGTH)];

/** Whether to mark a field as wrong. Text that is too long is marked at once, because it is often pasted. */
export function showsError(control: AbstractControl): boolean {
  return control.invalid && (control.touched || control.hasError('maxlength'));
}
