import {
  Category,
  CuisineType,
  DifficultyLevel,
  FullRecipe,
  RecipeIngredientLine,
  RecipeInput,
  RecipeInstructionStep,
  Tag,
} from '../../lib/api-client';

/** A recipe while it is being edited. */
export interface RecipeDraft {
  name: string;
  description: string;
  servings: number | null;
  ingredients: RecipeIngredientLine[];
  instructions: RecipeInstructionStep[];
  /** Null when it could not be loaded: it must then not be saved either. */
  metadata: MetadataDraft | null;
}

export interface MetadataDraft {
  /** Whether the recipe had metadata before editing. */
  stored: boolean;
  minutes: number | null;
  categories: Category[];
  tags: Tag[];
  cuisine: CuisineType | null;
  difficulty: DifficultyLevel | null;
}

export function toDraft(recipe: FullRecipe): RecipeDraft {
  const metadata = recipe.metadata;
  return {
    name: recipe.name,
    description: recipe.description,
    servings: recipe.serving_count,
    ingredients: recipe.ingredients,
    instructions: recipe.instructions,
    metadata: recipe.warnings.some(({ part }) => part === 'metadata')
      ? null
      : {
          stored: metadata !== null,
          minutes: metadata?.preparation_time ?? null,
          categories: metadata?.categories ?? [],
          tags: metadata?.tags ?? [],
          cuisine: metadata?.cuisine_type ?? null,
          difficulty: metadata?.difficulty_level ?? null,
        },
  };
}

/** Returns why the draft cannot be saved, or null. Mirrors the checks of the BFF. */
export function draftError(draft: RecipeDraft): string | null {
  if (!draft.name.trim()) {
    return 'Name is required.';
  }
  if (!draft.description.trim()) {
    return 'Description is required.';
  }
  if (!draft.servings) {
    return 'The number of servings is required.';
  }
  const emptyStep = draft.instructions.findIndex(({ description }) => !hasText(description));
  if (emptyStep !== -1) {
    return `Step ${emptyStep + 1} is empty.`;
  }
  if (draft.metadata && hasMetadata(draft.metadata) && !(draft.metadata.cuisine && draft.metadata.difficulty)) {
    return 'Choose a cuisine and a difficulty: categories, tags and cooking time are saved together with them.';
  }
  return null;
}

/** Builds the request. A part that is left out keeps its stored value. */
export function toInput(draft: RecipeDraft): RecipeInput {
  const input: RecipeInput = {
    name: draft.name.trim(),
    description: draft.description.trim(),
    serving_count: draft.servings ?? undefined,
    ingredients: draft.ingredients.map((line, index) => ({ ...line, position: index + 1 })),
    instructions: draft.instructions.map((step, index) => ({
      ...step,
      // The editor makes every space non-breaking, which would keep the text from wrapping.
      description: step.description.replaceAll('&nbsp;', ' '),
      sequence: index + 1,
    })),
  };

  const metadata = draft.metadata;
  if (metadata?.cuisine && metadata.difficulty) {
    input.metadata = {
      categories: metadata.categories,
      tags: metadata.tags,
      cuisine_type: metadata.cuisine,
      difficulty_level: metadata.difficulty,
      preparation_time: metadata.minutes ?? 0,
      serving_count: draft.servings ?? undefined,
    };
  }
  return input;
}

function hasMetadata(metadata: MetadataDraft): boolean {
  return metadata.stored
    || !!metadata.minutes
    || !!metadata.cuisine
    || !!metadata.difficulty
    || metadata.categories.length > 0
    || metadata.tags.length > 0;
}

/** Whether HTML from the editor, which leaves empty tags behind, says anything. */
function hasText(html: string | null): boolean {
  return !!html && (/<img\b/i.test(html) || html.replace(/<[^>]*>|&nbsp;/g, '').trim() !== '');
}
