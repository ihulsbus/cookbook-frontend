import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CategoryService, CuisinetypeService, Tag, TagService } from './api-client';
import { fetchAllPages } from './pagination';

/** The limit of the backend. */
export const MAX_NAME_LENGTH = 100;

/** The lists of names that recipes are sorted under. They work the same, also in the backend. */
export type NamedKind = 'tag' | 'category' | 'cuisine';

/** A tag, category or cuisine. */
export type NamedEntry = Tag;

/** Returns the entry that already has the name, or null for any other error. */
export function existingEntry(error: unknown, kind: NamedKind): NamedEntry | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
    return null;
  }
  return (error.error as Partial<Record<NamedKind, NamedEntry>> | null)?.[kind] ?? null;
}

/** What can be done with the entries of one kind. */
export interface NamedEntries {
  all(): Observable<NamedEntry[]>;
  create(name: string): Observable<NamedEntry>;
  rename(id: string, name: string): Observable<NamedEntry>;
  /** Gives every recipe with the first entry the second one, and deletes the first. */
  merge(id: string, into: string): Observable<NamedEntry>;
  delete(id: string): Observable<unknown>;
}

@Injectable({ providedIn: 'root' })
export class NamedEntriesService {
  private readonly tags = inject(TagService);
  private readonly categories = inject(CategoryService);
  private readonly cuisines = inject(CuisinetypeService);

  of(kind: NamedKind): NamedEntries {
    const { tags, categories, cuisines } = this;
    switch (kind) {
      case 'tag':
        return {
          all: () => fetchAllPages<NamedEntry>((page, limit) => tags.getAllTags(page, limit)),
          create: name => tags.createTag({ name } as NamedEntry),
          rename: (id, name) => tags.updateTag(id, { id, name }),
          merge: (id, into) => tags.mergeTag(id, { into }),
          delete: id => tags.deleteTag(id),
        };
      case 'category':
        return {
          all: () => fetchAllPages<NamedEntry>((page, limit) => categories.getAllCategory(page, limit)),
          create: name => categories.createCategory({ name } as NamedEntry),
          rename: (id, name) => categories.updateCategory(id, { id, name }),
          merge: (id, into) => categories.mergeCategory(id, { into }),
          delete: id => categories.deleteCategory(id),
        };
      case 'cuisine':
        return {
          all: () => fetchAllPages<NamedEntry>((page, limit) => cuisines.getAllCuisinetype(page, limit)),
          create: name => cuisines.createCuisinetype({ name } as NamedEntry),
          rename: (id, name) => cuisines.updateCuisinetype(id, { id, name }),
          merge: (id, into) => cuisines.mergeCuisinetype(id, { into }),
          delete: id => cuisines.deleteCuisinetype(id),
        };
    }
  }
}
