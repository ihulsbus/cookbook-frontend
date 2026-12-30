import { AbstractControl, ValidationErrors } from '@angular/forms';
import { RecipeSource, RecipeSourceType } from './api-client';

export type SourceField = 'title' | 'author' | 'url' | 'isbn' | 'issue' | 'page';

interface SourceKind {
  type: RecipeSourceType;
  label: string;
  fields: readonly SourceField[];
  required: readonly SourceField[];
}

/** Every type of source, with the fields it can have. The same as in the backend, which refuses any other. */
export const SOURCE_KINDS: readonly SourceKind[] = [
  { type: 'own', label: 'Own recipe', fields: [], required: [] },
  { type: 'website', label: 'Website', fields: ['url', 'title', 'author'], required: ['url'] },
  { type: 'book', label: 'Book', fields: ['title', 'author', 'isbn', 'page', 'url'], required: ['title'] },
  { type: 'magazine', label: 'Magazine', fields: ['title', 'author', 'issue', 'page', 'url'], required: ['title'] },
  { type: 'other', label: 'Other', fields: ['title', 'author', 'url'], required: ['title'] },
];

export function sourceKind(type: RecipeSourceType | null | undefined): SourceKind | undefined {
  return SOURCE_KINDS.find(kind => kind.type === type);
}

/** Only accepts what is safe to link to, so nothing like "javascript:". */
export function webUrl({ value }: AbstractControl<string>): ValidationErrors | null {
  const url = value.trim();
  return !url || (/^https?:\/\/[^/]/i.test(url) && URL.canParse(url)) ? null : { url: true };
}

/** Accepts an ISBN-10 or ISBN-13 with a correct check digit, with or without hyphens and spaces. */
export function isbn({ value }: AbstractControl<string>): ValidationErrors | null {
  const digits = value.replace(/[- ]/g, '').toUpperCase();
  return !value.trim() || isIsbn10(digits) || isIsbn13(digits) ? null : { isbn: true };
}

function isIsbn10(digits: string): boolean {
  return /^\d{9}[\dX]$/.test(digits) && weightedSum(digits, index => 10 - index) % 11 === 0;
}

function isIsbn13(digits: string): boolean {
  return /^97[89]\d{10}$/.test(digits) && weightedSum(digits, index => (index % 2 ? 3 : 1)) % 10 === 0;
}

function weightedSum(digits: string, weight: (index: number) => number): number {
  return [...digits].reduce((sum, digit, index) => sum + weight(index) * (digit === 'X' ? 10 : Number(digit)), 0);
}

/** Where the title links to. A link someone entered goes before the shop. */
export function sourceLink({ url, book_url }: RecipeSource): string | undefined {
  return url || book_url || undefined;
}
