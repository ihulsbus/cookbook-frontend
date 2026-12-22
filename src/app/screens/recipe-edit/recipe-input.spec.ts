import { FullRecipe } from '../../lib/api-client';
import { draftError, RecipeDraft, toDraft, toInput } from './recipe-input';

const cuisine_type = { id: 'c1', name: 'Italian' };
const difficulty_level = { id: 'd1', level: 2 };

function recipe(change: Partial<FullRecipe> = {}): FullRecipe {
  return {
    id: 'r1',
    name: 'Soup',
    description: 'Warm',
    serving_count: 4,
    owner_id: 'u1',
    visibility: 'private',
    created_at: '',
    updated_at: '',
    ingredients: [
      { ingredient_id: 'i1', quantity: '1', unit_id: 'u1', note: 'ripe', optional: true, position: 1 },
      { ingredient_id: 'i2', quantity: '0.5', unit_id: 'u1', position: 2 },
    ],
    instructions: [
      { id: 's1', sequence: 1, description: '<p>Chop</p>', media_id: 'm1' },
      { id: 's2', sequence: 2, description: '<p>Cook</p>' },
    ],
    metadata: { categories: [], tags: [{ id: 't1', name: 'Vegan' }], cuisine_type, difficulty_level, preparation_time: 30 },
    images: [],
    warnings: [],
    ...change,
  };
}

function draft(change: Partial<RecipeDraft> = {}): RecipeDraft {
  return { ...toDraft(recipe()), ...change };
}

describe('toInput', () => {
  it('sends back what was loaded, including fields the editor does not show', () => {
    const { ingredients, instructions, metadata } = recipe();

    expect(toInput(draft())).toEqual({
      name: 'Soup',
      description: 'Warm',
      serving_count: 4,
      ingredients,
      instructions,
      metadata: { ...metadata, serving_count: 4 },
    });
  });

  it('renumbers ingredients and steps', () => {
    const changed = draft();
    changed.ingredients.shift();
    changed.instructions.reverse();

    const input = toInput(changed);

    expect(input.ingredients?.map(line => [line.ingredient_id, line.position])).toEqual([['i2', 1]]);
    expect(input.instructions?.map(step => [step.id, step.sequence])).toEqual([['s2', 1], ['s1', 2]]);
  });

  it('makes the spaces of the editor breakable again', () => {
    const input = toInput(draft({ instructions: [{ sequence: 1, description: '<p>Chop&nbsp;it&nbsp;up</p>' }] }));
    expect(input.instructions?.[0].description).toBe('<p>Chop it up</p>');
  });

  it('leaves out metadata that could not be loaded, so that it is not erased', () => {
    const loaded = toDraft(recipe({ metadata: null, warnings: [{ part: 'metadata', message: 'down' }] }));

    expect(draftError(loaded)).toBeNull();
    expect(toInput(loaded)).not.toHaveProperty('metadata');
  });

  it('leaves out metadata of a recipe that has none', () => {
    const loaded = toDraft(recipe({ metadata: null }));

    expect(draftError(loaded)).toBeNull();
    expect(toInput(loaded)).not.toHaveProperty('metadata');
  });
});

describe('draftError', () => {
  it('accepts a complete recipe', () => {
    expect(draftError(draft())).toBeNull();
  });

  it.each<[string, Partial<RecipeDraft>]>([
    ['Name is required.', { name: ' ' }],
    ['Description is required.', { description: '' }],
    ['The number of servings is required.', { servings: null }],
    ['Step 1 is empty.', { instructions: [{ sequence: 1, description: '<p>&nbsp;</p>' }] }],
  ])('says "%s"', (message, change) => {
    expect(draftError(draft(change))).toBe(message);
  });

  it('accepts a step with only a picture', () => {
    expect(draftError(draft({ instructions: [{ sequence: 1, description: '<p><img src="a.png"></p>' }] }))).toBeNull();
  });

  it('asks for a cuisine and difficulty when other metadata is filled in', () => {
    const changed = toDraft(recipe({ metadata: null }));
    changed.metadata!.minutes = 10;
    expect(draftError(changed)).toContain('Choose a cuisine and a difficulty');
  });

  it('does not let the stored cuisine be dropped silently', () => {
    const changed = draft();
    changed.metadata!.cuisine = null;
    expect(draftError(changed)).toContain('Choose a cuisine and a difficulty');
  });
});
