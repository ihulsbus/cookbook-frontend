import { DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fetchAllPages } from './pagination';

/** All options of a field, which can be loaded again when that fails. */
export class Catalog<T> {
  readonly items = signal<T[]>([]);
  readonly failed = signal(false);

  constructor(
    private readonly name: string,
    private readonly fetchPage: Parameters<typeof fetchAllPages<T>>[0],
    private readonly destroyRef: DestroyRef,
  ) {
    this.load();
  }

  private load(): void {
    this.failed.set(false);
    fetchAllPages<T>(this.fetchPage)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: items => this.items.set(items),
        error: () => this.failed.set(true),
      });
  }

  /** What to tell the user, or nothing when all of them are there. */
  static error(catalogs: Catalog<unknown>[]): string {
    const names = catalogs.filter(catalog => catalog.failed()).map(({ name }) => name);
    const last = names.pop();
    return last ? `The ${names.length ? `${names.join(', ')} and ${last}` : last} could not be loaded.` : '';
  }

  static retry(catalogs: Catalog<unknown>[]): void {
    catalogs.filter(catalog => catalog.failed()).forEach(catalog => catalog.load());
  }
}
