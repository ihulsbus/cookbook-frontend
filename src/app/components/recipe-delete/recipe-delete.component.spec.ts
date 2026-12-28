import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { RecipeService } from '../../lib/api-client';
import { RecipeRestoreService } from '../../lib/recipe-restore.service';
import { ToastAction } from '../../lib/toast-action';
import { AuthService } from '../../lib/auth/auth.service';
import { RecipeDeleteComponent } from './recipe-delete.component';

describe('RecipeDeleteComponent', () => {
  const recipes = { deleteRecipe: vi.fn() };
  const trash = { restore: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };

  beforeEach(() => vi.resetAllMocks());

  function create(user: { sub?: string } | null = { sub: 'owner' }) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RecipeService, useValue: recipes },
        { provide: RecipeRestoreService, useValue: trash },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: { user: signal(user) } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RecipeDeleteComponent);
    fixture.componentRef.setInput('recipe', { id: 'r1', name: 'Soup', owner_id: 'owner' });
    const deleted = vi.fn();
    fixture.componentInstance.deleted.subscribe(deleted);
    let question: Confirmation | undefined;
    vi.spyOn(fixture.debugElement.injector.get(ConfirmationService), 'confirm').mockImplementation(function (this: ConfirmationService, confirmation) {
      question = confirmation;
      return this;
    });
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    return { button, deleted, navigate, accept: () => question?.accept?.() };
  }

  it('deletes only after the confirmation, and returns to the list', () => {
    recipes.deleteRecipe.mockReturnValue(of(null));
    const { button, deleted, navigate, accept } = create();

    button?.click();
    expect(recipes.deleteRecipe).not.toHaveBeenCalled();

    accept();
    expect(recipes.deleteRecipe).toHaveBeenCalledWith('r1');
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', detail: 'Soup' }));
    expect(deleted).toHaveBeenCalledBefore(navigate);
    expect(navigate).toHaveBeenCalledWith(['/app/recipes']);
  });

  it('can be undone', () => {
    recipes.deleteRecipe.mockReturnValue(of(null));
    trash.restore.mockReturnValue(of(undefined));
    const { button, navigate, accept } = create();
    button?.click();
    accept();

    const { data } = messages.add.mock.calls[0][0] as { data: ToastAction };
    expect(data.label).toBe('Undo');
    data.run();

    expect(trash.restore).toHaveBeenCalledWith('r1');
    expect(navigate).toHaveBeenLastCalledWith(['/app/recipes', 'r1']);
  });

  it('says so when it cannot be undone', () => {
    recipes.deleteRecipe.mockReturnValue(of(null));
    trash.restore.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const { button, accept } = create();
    button?.click();
    accept();
    (messages.add.mock.calls[0][0] as { data: ToastAction }).data.run();

    expect(messages.add).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'error', summary: 'Not restored' }));
  });

  it('stays on the page when the deletion fails', () => {
    recipes.deleteRecipe.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { error: 'recipe not found' } })));
    const { button, deleted, navigate, accept } = create();

    button?.click();
    accept();

    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'recipe not found' }));
    expect(deleted).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([[{ sub: 'someone else' }], [{}], [null]])('shows nothing to %o', user => {
    expect(create(user).button).toBeNull();
  });
});
