import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import Big from 'big.js';

/** People weigh 100 ml, the API wants the weight of 1 ml. */
export const DENSITY_VOLUME = 100;
/** The database keeps 4 decimals and 6 digits before them. */
const DECIMALS = 4;
const LIMIT = 1_000_000;

/** What the API stores for something that weighs this many grams per `amount`, or nothing for an empty field. */
export function weightPerOne(grams: number | null, amount = 1): string | undefined {
  return grams === null ? undefined : new Big(grams).div(amount).round(DECIMALS).toFixed();
}

/** The grams to show for a value of the API. Nothing for 0 as well, which means as little as no value. */
export function gramsPer(stored: string | null | undefined, amount = 1): number | null {
  return stored ? new Big(stored).times(amount).toNumber() || null : null;
}

/** Accepts an empty field, or a weight that is still above 0 and not too large once it is stored. */
export function weightValidator(amount = 1): ValidatorFn {
  return ({ value }: AbstractControl<number | null>): ValidationErrors | null => {
    const stored = weightPerOne(value, amount);
    return stored === undefined || (new Big(stored).gt(0) && new Big(stored).lt(LIMIT)) ? null : { weight: true };
  };
}
