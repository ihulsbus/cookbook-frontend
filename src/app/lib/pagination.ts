import { EMPTY, expand, Observable, reduce } from 'rxjs';
import { PaginationMetadata } from './api-client';

const PAGE_SIZE = 100; // the most the backend allows

interface Page<T> {
  data?: T[];
  pagination?: PaginationMetadata;
}

/**
 * Fetches every page of a list, for pickers that need a whole catalog.
 * Emits once, with all items.
 */
export function fetchAllPages<T>(fetchPage: (page: number, limit: number) => Observable<Page<T>>): Observable<T[]> {
  let page = 1;
  return fetchPage(page, PAGE_SIZE).pipe(
    expand(({ pagination }) => (pagination?.has_next ? fetchPage(++page, PAGE_SIZE) : EMPTY)),
    reduce((items, { data }) => items.concat(data ?? []), [] as T[]),
  );
}
