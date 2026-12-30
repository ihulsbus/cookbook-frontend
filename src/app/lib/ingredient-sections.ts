import Big from 'big.js';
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

/** Shows a recipe for `to` servings that was written for `from`. */
export interface Scale {
  from: number;
  to: number;
}

/** Amounts are stored with this many decimals. */
const DECIMALS = 4;
/** The short name of the unit for whole things, such as eggs. */
const PIECES = 'pcs';
const FRACTIONS: Partial<Record<string, string>> = { '0.25': '¼', '0.3333': '⅓', '0.5': '½', '0.6667': '⅔', '0.75': '¾' };

/** The amount of a line for the chosen number of servings, or nothing for a line without an amount. */
export function scaledAmountText({ quantity, unit_short_name: unit = '' }: RecipeIngredientLine, { from, to }: Scale): string {
  // Multiplies first, so that dividing cannot lose anything that is multiplied again.
  const exact = new Big(quantity).times(to).div(from);
  if (exact.eq(0)) {
    return '';
  }
  const rounded = exact.round(DECIMALS);
  const amount = rounded.eq(0) ? '< 0.0001' : unit === PIECES ? withFraction(rounded) : rounded.toFixed();
  return `${amount} ${unit}`.trim();
}

/** For example "1½" for 1.5. Other amounts stay decimal. */
function withFraction(amount: Big): string {
  const whole = amount.round(0, Big.roundDown);
  const fraction = FRACTIONS[amount.minus(whole).toFixed()];
  return fraction ? `${whole.eq(0) ? '' : whole.toFixed()}${fraction}` : amount.toFixed();
}
