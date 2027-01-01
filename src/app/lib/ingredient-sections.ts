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
/** The short names of units that are cut or spooned, not weighed. Scaled amounts show them as fractions. */
const FRACTION_UNITS = new Set([PIECES, 'cloves', 'tsp', 'tbsp', 'c', 'pn']);
/** The smallest part of those units that can be cut or measured. */
const SMALLEST_PART = new Big(0.125);
/** Units that are so small that decimals do not matter from 10 up. */
const SMALL_UNITS = new Set(['mg', 'g', 'ml']);
const FRACTIONS = [
  { value: new Big(0), text: '' },
  { value: new Big(0.125), text: '⅛' },
  { value: new Big(0.25), text: '¼' },
  { value: new Big(1).div(3), text: '⅓' },
  { value: new Big(0.5), text: '½' },
  { value: new Big(2).div(3), text: '⅔' },
  { value: new Big(0.75), text: '¾' },
  { value: new Big(1), text: '' },
];

/**
 * The amount of a line for the chosen number of servings, or nothing for a line without an amount.
 * Rounds to what can be measured in a kitchen, but leaves the amounts of the recipe itself as they were written.
 */
export function scaledAmountText({ quantity, unit_short_name: unit = '' }: RecipeIngredientLine, { from, to }: Scale): string {
  // Multiplies first, so that dividing cannot lose anything that is multiplied again.
  const exact = new Big(quantity).times(to).div(from);
  if (exact.eq(0)) {
    return '';
  }
  let amount: string;
  if (from === to) {
    amount = unit === PIECES ? asWritten(exact) : exact.toFixed();
  } else {
    amount = FRACTION_UNITS.has(unit) ? nearestFraction(exact) : roundedDecimal(exact, unit);
  }
  return `${amount} ${unit}`.trim();
}

/** The lowest number of servings a recipe can be shown for. */
export interface ServingsLimit {
  servings: number;
  /** The ingredient that cannot be divided any further, unless the limit is 1 serving. */
  line?: RecipeIngredientLine;
}

/** Finds the ingredient that is the first to become too small to cut or measure. Other units never do. */
export function servingsLimit(lines: RecipeIngredientLine[], from: number): ServingsLimit {
  return lines.reduce<ServingsLimit>((limit, line) => {
    const quantity = new Big(line.quantity);
    if (!FRACTION_UNITS.has(line.unit_short_name ?? '') || quantity.eq(0)) {
      return limit;
    }
    // A third is stored as 0.3333, which must not ask for a whole serving more.
    const needed = SMALLEST_PART.times(from).div(quantity).round(2).round(0, Big.roundUp).toNumber();
    // The recipe itself can already use less than that.
    const servings = Math.min(needed, from);
    return servings > limit.servings ? { servings, line } : limit;
  }, { servings: 1 });
}

/** For example "1½" for 1.5. Other amounts stay decimal. */
function asWritten(amount: Big): string {
  const { whole, rest } = split(amount);
  const fraction = FRACTIONS.find(({ value, text }) => text && value.round(DECIMALS).eq(rest));
  return fraction ? withFraction(whole, fraction.text) : amount.toFixed();
}

function nearestFraction(amount: Big): string {
  if (amount.round(3).lt(SMALLEST_PART)) {
    return `< ${asWritten(SMALLEST_PART)}`;
  }
  const { whole, rest } = split(amount);
  const nearest = FRACTIONS
    // Ascending, so that an amount halfway between two goes up, as it does for decimals.
    .reduce((best, fraction) => (fraction.value.minus(rest).abs().lte(best.value.minus(rest).abs()) ? fraction : best), FRACTIONS[0]);
  return withFraction(nearest.value.eq(1) ? whole.plus(1) : whole, nearest.text);
}

function roundedDecimal(amount: Big, unit: string): string {
  const small = SMALL_UNITS.has(unit);
  let rounded: Big;
  if (small && amount.gte(1)) {
    rounded = amount.round(amount.gte(10) ? 0 : 1);
  } else if (!small && amount.gte(0.1)) {
    rounded = amount.round(2);
  } else {
    rounded = amount.prec(2).round(DECIMALS);
  }
  return rounded.eq(0) ? '< 0.0001' : rounded.toFixed();
}

function split(amount: Big): { whole: Big; rest: Big } {
  const whole = amount.round(0, Big.roundDown);
  return { whole, rest: amount.minus(whole) };
}

function withFraction(whole: Big, fraction: string): string {
  return `${whole.eq(0) && fraction ? '' : whole.toFixed()}${fraction}`;
}
