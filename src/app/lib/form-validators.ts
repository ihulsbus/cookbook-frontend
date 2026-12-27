import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Like Validators.required, but does not accept only spaces. */
export function notBlank({ value }: AbstractControl<string | null>): ValidationErrors | null {
  return value?.trim() ? null : { required: true };
}
