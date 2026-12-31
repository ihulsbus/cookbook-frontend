import { Allergen } from './api-client';

/** The names in the order of EU Regulation 1169/2011, Annex II. */
const LABELS: Record<Allergen, string> = {
  gluten: 'Gluten',
  crustaceans: 'Crustaceans',
  eggs: 'Eggs',
  fish: 'Fish',
  peanuts: 'Peanuts',
  soy: 'Soy',
  milk: 'Milk',
  nuts: 'Nuts',
  celery: 'Celery',
  mustard: 'Mustard',
  sesame: 'Sesame',
  sulphites: 'Sulphites',
  lupin: 'Lupin',
  molluscs: 'Molluscs',
};

export const ALLERGENS = Object.entries(LABELS).map(([id, label]) => ({ id: id as Allergen, label }));

/** The name of an allergen. A newer backend may know one that this version does not. */
export function allergenLabel(allergen: Allergen): string {
  return LABELS[allergen] ?? allergen;
}
