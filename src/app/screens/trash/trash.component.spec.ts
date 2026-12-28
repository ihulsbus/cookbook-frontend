import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { RecipeService } from '../../lib/api-client';
import { RecipeRestoreService } from '../../lib/recipe-restore.service';
import { TrashComponent } from './trash.component';

describe('TrashComponent', () => {
  const recipeService = { getAllRecipes: vi.fn() };
  const trash = { restore: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };
  const inHours = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

  beforeEach(() => {
    vi.resetAllMocks();
    recipeService.getAllRecipes.mockReturnValue(of({ data: [{ id: 'r1', name: 'Soup', purge_at: inHours(12.5 * 24) }, { id: 'r2', name: 'Pie', purge_at: inHours(3) }] }));
  });

  function create() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: RecipeService, useValue: recipeService }, { provide: RecipeRestoreService, useValue: trash }, { provide: MessageService, useValue: messages }],
    });
    const fixture = TestBed.createComponent(TrashComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const restoreFirst = () => {
      element.querySelector('button')?.click();
      fixture.detectChanges();
    };
    return { element, restoreFirst };
  }

  it('lists deleted recipes with the time that is left', () => {
    const text = create().element.textContent;

    expect(recipeService.getAllRecipes).toHaveBeenCalledWith(1, 100, 'trash');
    expect(text).toContain('13 days left');
    expect(text).toContain('Less than a day left');
  });

  it('removes a recipe from the list once it is restored', () => {
    trash.restore.mockReturnValue(of(undefined));
    const { element, restoreFirst } = create();
    restoreFirst();

    expect(trash.restore).toHaveBeenCalledWith('r1');
    expect(element.textContent).not.toContain('Soup');
    expect(element.textContent).toContain('Pie');
  });

  it('keeps the recipe when restoring fails', () => {
    trash.restore.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { error: 'not found' } })));
    const { element, restoreFirst } = create();
    restoreFirst();

    expect(element.textContent).toContain('Soup');
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'not found' }));
  });

  it('says that the trash is empty', () => {
    recipeService.getAllRecipes.mockReturnValue(of({ data: null }));
    expect(create().element.textContent).toContain('The trash is empty.');
  });

  it('says when the trash could not be loaded', () => {
    recipeService.getAllRecipes.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(create().element.textContent).toContain('The trash could not be loaded.');
  });
});
