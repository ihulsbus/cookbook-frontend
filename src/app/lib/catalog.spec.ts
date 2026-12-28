import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Catalog } from './catalog';

describe('Catalog', () => {
  const failure = () => throwError(() => new Error());
  const create = (name: string, fetch: () => ReturnType<typeof failure>) => new Catalog<string>(name, fetch, TestBed.inject(DestroyRef));

  it('names what is missing, and loads only that again', () => {
    const tags = vi.fn(failure);
    const units = vi.fn(() => of({ data: ['Gram'] }) as never);
    const catalogs = [create('categories', failure), create('units', units), create('cuisines', failure), create('tags', tags)];
    expect(Catalog.error(catalogs)).toBe('The categories, cuisines and tags could not be loaded.');

    tags.mockReturnValue(of({ data: ['Vegan'] }) as never);
    Catalog.retry(catalogs);

    expect(catalogs[3].items()).toEqual(['Vegan']);
    expect(units).toHaveBeenCalledTimes(1);
    expect(Catalog.error(catalogs)).toBe('The categories and cuisines could not be loaded.');
  });

  it('says nothing when all is there', () => {
    expect(Catalog.error([create('units', () => of({ data: [] }) as never)])).toBe('');
  });
});
