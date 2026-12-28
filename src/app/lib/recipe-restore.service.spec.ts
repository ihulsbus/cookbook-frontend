import { TestBed } from '@angular/core/testing';
import { defer, of, throwError } from 'rxjs';
import { BffService, RecipeService } from './api-client';
import { RecipeRestoreService } from './recipe-restore.service';

describe('RecipeRestoreService', () => {
  const restoreRecipe = vi.fn();
  const read = vi.fn();
  const done = vi.fn();
  const failed = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        { provide: RecipeService, useValue: { restoreRecipe } },
        { provide: BffService, useValue: { getFullRecipe: () => defer(() => read()) } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  const restore = () => TestBed.inject(RecipeRestoreService).restore('r1').subscribe({ next: done, error: failed });

  it('waits until the recipe can be opened', () => {
    restoreRecipe.mockReturnValue(of({}));
    read.mockReturnValueOnce(throwError(() => new Error('not yet'))).mockReturnValue(of({}));
    restore();
    expect(done).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('does not wait forever', () => {
    restoreRecipe.mockReturnValue(of({}));
    read.mockReturnValue(throwError(() => new Error('down')));
    restore();
    vi.advanceTimersByTime(6000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('passes on that restoring failed', () => {
    restoreRecipe.mockReturnValue(throwError(() => new Error('gone')));
    restore();
    expect(failed).toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });
});
