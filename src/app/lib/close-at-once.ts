import { AutoComplete } from 'primeng/autocomplete';

/**
 * Motion options for a list that can reopen right after it closed, because the user picks something and types on.
 * PrimeNG 22 would close the reopened list and empty the field when the closing animation ends just then.
 */
export const CLOSE_AT_ONCE: ReturnType<AutoComplete['motionOptions']> = { duration: { leave: 0 } };
