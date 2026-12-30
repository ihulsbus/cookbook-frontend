import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { RecipeSource, RecipeSourceType } from '../../lib/api-client';
import { notBlank } from '../../lib/form-validators';
import { isbn, SourceField, sourceKind, webUrl } from '../../lib/recipe-source';

export type SourceForm = FormGroup<{ type: FormControl<RecipeSourceType | null> } & Record<SourceField, FormControl<string>>>;

/** The limits of the backend. An ISBN is checked as a whole. */
const CHECKS: Record<SourceField, ValidatorFn[]> = {
  title: [Validators.maxLength(255)],
  author: [Validators.maxLength(255)],
  url: [Validators.maxLength(2048), webUrl],
  isbn: [isbn],
  issue: [Validators.maxLength(50)],
  page: [Validators.maxLength(50)],
};
const FIELDS = Object.keys(CHECKS) as SourceField[];

/** Builds the fields for where a recipe comes from. Choosing another type clears the fields it does not have. */
export function sourceForm(source: RecipeSource | null | undefined): SourceForm {
  const type = new FormControl<RecipeSourceType | null>(source?.type ?? null);
  const field = (name: SourceField) =>
    new FormControl(source?.[name] ?? '', { nonNullable: true, validators: [...CHECKS[name], requiredFor(name, type)] });

  const form: SourceForm = new FormGroup({
    type,
    title: field('title'),
    author: field('author'),
    url: field('url'),
    isbn: field('isbn'),
    issue: field('issue'),
    page: field('page'),
  });
  type.valueChanges.subscribe(chosen => {
    const fields = sourceKind(chosen)?.fields ?? [];
    for (const name of FIELDS) {
      const control = form.controls[name];
      control.markAsUntouched(); // it may only now be required
      control.setValue(fields.includes(name) ? control.value : '');
    }
  });
  return form;
}

function requiredFor(name: SourceField, type: AbstractControl<RecipeSourceType | null>): ValidatorFn {
  return (control): ValidationErrors | null => (sourceKind(type.value)?.required.includes(name) ? notBlank(control) : null);
}

/** Builds the source to save, or null for a recipe without one. */
export function toSource(form: SourceForm): RecipeSource | null {
  const { type, ...values } = form.getRawValue();
  const kind = sourceKind(type);
  if (!kind) {
    return null;
  }
  const filled = kind.fields.map(name => [name, values[name].trim()]).filter(([, value]) => value);
  return { type: kind.type, ...Object.fromEntries(filled) };
}
