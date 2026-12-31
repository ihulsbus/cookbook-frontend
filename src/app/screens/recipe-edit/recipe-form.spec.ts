import { FullRecipe } from '../../lib/api-client';
import { stepForm, toForm, toInput } from './recipe-form';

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
    source: null,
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
    allergens: { recipe_id: 'r1', contains: [], unknown: [], unknown_ingredient_ids: [] },
    warnings: [],
    permissions: { canEdit: true, canDelete: true, canShare: true },
    ...change,
  };
}

describe('toInput', () => {
  it('sends back what was loaded, including fields the editor does not show', () => {
    const { ingredients, instructions, metadata } = recipe();

    expect(toInput(toForm(recipe()))).toEqual({
      name: 'Soup',
      description: 'Warm',
      serving_count: 4,
      source: null,
      ingredients,
      instructions,
      metadata: { ...metadata, serving_count: 4 },
    });
  });

  it('saves where the recipe comes from', () => {
    const form = toForm(recipe({ source: { type: 'website', url: 'https://example.com' } }));
    expect(toInput(form).source).toEqual({ type: 'website', url: 'https://example.com' });
    form.controls.source.controls.url.setValue('javascript:alert(1)');
    expect(form.valid).toBe(false);
  });

  it('renumbers ingredients and steps', () => {
    const form = toForm(recipe());
    const { ingredients, steps } = form.controls;
    ingredients.setValue(ingredients.value.slice(1));
    const first = steps.at(0);
    steps.removeAt(0);
    steps.push(first);

    const input = toInput(form);

    expect(input.ingredients?.map(line => [line.ingredient_id, line.position])).toEqual([['i2', 1]]);
    expect(input.instructions?.map(step => [step.id, step.sequence])).toEqual([['s2', 1], ['s1', 2]]);
  });

  it('makes the spaces of the editor breakable again', () => {
    const form = toForm(recipe());
    form.controls.steps.at(0).controls.description.setValue('<p>Chop&nbsp;it&nbsp;up</p>');
    expect(toInput(form).instructions?.[0].description).toBe('<p>Chop it up</p>');
  });

  it('leaves out metadata that could not be loaded, so that it is not erased', () => {
    const form = toForm(recipe({ metadata: null, warnings: [{ part: 'metadata', message: 'down' }] }));

    expect(form.valid).toBe(true);
    expect(toInput(form)).not.toHaveProperty('metadata');
  });

  it('leaves out metadata of a recipe that has none', () => {
    const form = toForm(recipe({ metadata: null }));

    expect(form.valid).toBe(true);
    expect(toInput(form)).not.toHaveProperty('metadata');
  });
});

describe('toForm', () => {
  it('accepts a complete recipe', () => {
    expect(toForm(recipe()).valid).toBe(true);
  });

  it.each([
    ['name', ' '],
    ['description', ''],
    ['servings', null],
    ['servings', 0],
  ] as const)('refuses %s "%s"', (field, value) => {
    const form = toForm(recipe());
    form.controls[field].setValue(value as never);
    expect(form.controls[field].valid).toBe(false);
  });

  it('needs at least one step', () => {
    const form = toForm(recipe({ instructions: [] }));
    expect(form.controls.steps.valid).toBe(false);

    form.controls.steps.push(stepForm());
    expect(form.controls.steps.valid).toBe(false); // still empty

    form.controls.steps.at(0).controls.description.setValue('<p>Cook</p>');
    expect(form.valid).toBe(true);
  });

  it.each([
    ['<p>&nbsp;</p>', false],
    ['<p><img src="a.png"></p>', true],
  ])('judges the step %s', (description, valid) => {
    const form = toForm(recipe());
    form.controls.steps.at(0).controls.description.setValue(description);
    expect(form.valid).toBe(valid);
  });

  it('asks for a cuisine and difficulty when other metadata is filled in', () => {
    const metadata = toForm(recipe({ metadata: null })).controls.metadata!;
    metadata.controls.minutes.setValue(10);
    expect(metadata.errors).toEqual({ incomplete: true });
  });

  it('does not let the stored cuisine be dropped silently', () => {
    const metadata = toForm(recipe()).controls.metadata!;
    metadata.reset({ minutes: null, categories: [], tags: [], cuisine: null, difficulty: null });
    expect(metadata.errors).toEqual({ incomplete: true });
  });
});
