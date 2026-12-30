import { AbstractControl, FormArray, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { SourceForm, sourceForm, toSource } from '../../components/source-editor/source-form';
import { Category, CuisineType, FullRecipe, RecipeIngredientLine, RecipeInput, RecipeInstructionStep, Tag } from '../../lib/api-client';
import { NamedDifficulty, withName } from '../../lib/difficulty';
import { descriptionValidators, notBlank } from '../../lib/form-validators';

export type StepForm = FormGroup<{
  /** The step as loaded, to keep the fields the editor does not show. */
  stored: FormControl<RecipeInstructionStep | null>;
  description: FormControl<string>;
}>;

export type MetadataForm = FormGroup<{
  minutes: FormControl<number | null>;
  categories: FormControl<Category[]>;
  tags: FormControl<Tag[]>;
  cuisine: FormControl<CuisineType | null>;
  difficulty: FormControl<NamedDifficulty | null>;
}>;

export type RecipeForm = FormGroup<{
  name: FormControl<string>;
  description: FormControl<string>;
  servings: FormControl<number | null>;
  source: SourceForm;
  ingredients: FormControl<RecipeIngredientLine[]>;
  steps: FormArray<StepForm>;
  /** Absent when it could not be loaded: it must then not be saved either. */
  metadata?: MetadataForm;
}>;

/** Builds the form to edit a recipe. The validators mirror the checks of the BFF. */
export function toForm(recipe: FullRecipe): RecipeForm {
  const form: RecipeForm = new FormGroup({
    name: new FormControl(recipe.name, { nonNullable: true, validators: notBlank }),
    description: new FormControl(recipe.description, { nonNullable: true, validators: descriptionValidators }),
    servings: new FormControl<number | null>(recipe.serving_count, [Validators.required, Validators.min(1)]),
    source: sourceForm(recipe.source),
    ingredients: new FormControl(recipe.ingredients, { nonNullable: true }),
    steps: new FormArray(recipe.instructions.map(step => stepForm(step)), Validators.required),
  });
  if (!recipe.warnings.some(({ part }) => part === 'metadata')) {
    form.addControl('metadata', metadataForm(recipe));
  }
  return form;
}

export function stepForm(stored: RecipeInstructionStep | null = null): StepForm {
  return new FormGroup({
    stored: new FormControl(stored),
    description: new FormControl(stored?.description ?? '', { nonNullable: true, validators: notEmptyHtml }),
  });
}

function metadataForm({ metadata }: FullRecipe): MetadataForm {
  return new FormGroup(
    {
      minutes: new FormControl(metadata?.preparation_time ?? null),
      categories: new FormControl(metadata?.categories ?? [], { nonNullable: true }),
      tags: new FormControl(metadata?.tags ?? [], { nonNullable: true }),
      cuisine: new FormControl(metadata?.cuisine_type ?? null),
      difficulty: new FormControl(metadata?.difficulty_level ? withName(metadata.difficulty_level) : null),
    },
    metadata ? cuisineAndDifficulty : cuisineAndDifficultyIfUsed,
  );
}

/** The backend saves cooking time, categories and tags only together with a cuisine and a difficulty. */
function cuisineAndDifficulty(group: AbstractControl): ValidationErrors | null {
  const { cuisine, difficulty } = (group as MetadataForm).getRawValue();
  return cuisine && difficulty ? null : { incomplete: true };
}

function cuisineAndDifficultyIfUsed(group: AbstractControl): ValidationErrors | null {
  const { minutes, categories, tags, cuisine, difficulty } = (group as MetadataForm).getRawValue();
  const used = minutes || categories?.length || tags?.length || cuisine || difficulty;
  return used ? cuisineAndDifficulty(group) : null;
}

/** Builds the request. A part that is left out keeps its stored value. */
export function toInput(form: RecipeForm): RecipeInput {
  const { name, description, servings, ingredients, steps, metadata } = form.getRawValue();
  const input: RecipeInput = {
    name: name.trim(),
    description: description.trim(),
    serving_count: servings ?? undefined,
    source: toSource(form.controls.source),
    ingredients: ingredients.map((line, index) => ({ ...line, position: index + 1 })),
    instructions: steps.map((step, index) => ({
      ...step.stored,
      // The editor makes every space non-breaking, which would keep the text from wrapping.
      description: step.description.replaceAll('&nbsp;', ' '),
      sequence: index + 1,
    })),
  };
  if (metadata?.cuisine && metadata.difficulty) {
    const { id, level } = metadata.difficulty;
    input.metadata = {
      categories: metadata.categories,
      tags: metadata.tags,
      cuisine_type: metadata.cuisine,
      difficulty_level: { id, level },
      preparation_time: metadata.minutes ?? 0,
      serving_count: servings ?? undefined,
    };
  }
  return input;
}

/** Refuses HTML that says nothing: the editor leaves empty tags behind. */
function notEmptyHtml({ value }: AbstractControl<string | null>): ValidationErrors | null {
  const html = value ?? '';
  return /<img\b/i.test(html) || html.replace(/<[^>]*>|&nbsp;/g, '').trim() ? null : { required: true };
}
