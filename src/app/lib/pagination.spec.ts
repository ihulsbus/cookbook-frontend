import { of, throwError } from 'rxjs';
import { fetchAllPages } from './pagination';

describe('fetchAllPages', () => {
  it('joins every page, in order', () => {
    const fetchPage = vi.fn((page: number) => of({ data: [`item ${page}`], pagination: { page, has_next: page < 3 } }));
    let items: string[] = [];

    fetchAllPages(fetchPage).subscribe(result => (items = result));

    expect(items).toEqual(['item 1', 'item 2', 'item 3']);
    expect(fetchPage.mock.calls).toEqual([[1, 100], [2, 100], [3, 100]]);
  });

  it('returns an empty list for an empty catalog', () => {
    const next = vi.fn();
    fetchAllPages(() => of({})).subscribe(next);
    expect(next).toHaveBeenCalledExactlyOnceWith([]);
  });

  it('fails if a page fails, rather than returning half a list', () => {
    const next = vi.fn();
    const error = vi.fn();

    fetchAllPages(page => (page === 1 ? of({ data: [1], pagination: { page, has_next: true } }) : throwError(() => new Error('down'))))
      .subscribe({ next, error });

    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnce();
  });
});
