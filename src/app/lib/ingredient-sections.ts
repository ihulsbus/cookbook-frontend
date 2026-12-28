import { RecipeIngredientLine } from './api-client';

/** Ingredients under one heading. The name is empty for those without a heading. */
export interface IngredientSection {
  name: string;
  lines: RecipeIngredientLine[];
}

/** Groups the lines by section, those without one first. Sections in `known` keep that order, even without lines. */
export function groupBySection(lines: RecipeIngredientLine[], known: string[] = []): IngredientSection[] {
  const names = new Set(['', ...known, ...lines.map(sectionOf)]);
  return [...names].map(name => ({ name, lines: lines.filter(line => sectionOf(line) === name) }));
}

export function sectionOf({ section }: RecipeIngredientLine): string {
  return section ?? '';
}

/** The amount of a line with its unit, or nothing for a line without an amount. */
export function amountText({ quantity }: RecipeIngredientLine, unit = ''): string {
  return Number(quantity) ? `${quantity} ${unit}`.trim() : '';
}
