import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { Observable, of, throwError } from 'rxjs';
import { Recipe, RecipeService } from '../api-client';
import { canEditGuard } from './can-edit.guard';

@Component({ changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
class PageComponent {}

describe('canEditGuard', () => {
  const add = vi.fn();

  async function edit(recipe: Observable<Partial<Recipe>>) {
    add.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'app/recipes/:id', component: PageComponent },
          { path: 'app/recipes/:id/edit', component: PageComponent, canActivate: [canEditGuard] },
        ]),
        { provide: RecipeService, useValue: { getRecipe: () => recipe } },
        { provide: MessageService, useValue: { add } },
      ],
    });
    await RouterTestingHarness.create('/app/recipes/r1/edit');
    await new Promise(resolve => setTimeout(resolve));
    return TestBed.inject(Router).url;
  }

  it('lets someone edit who may', async () => {
    expect(await edit(of({ permissions: { canEdit: true, canDelete: false, canShare: false } }))).toBe('/app/recipes/r1/edit');
    expect(add).not.toHaveBeenCalled();
  });

  it('sends anyone else to the recipe, and says why', async () => {
    expect(await edit(of({ permissions: { canEdit: false, canDelete: false, canShare: false } }))).toBe('/app/recipes/r1');
    expect(add).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ severity: 'warn' }));
  });

  it('leaves errors to the edit screen', async () => {
    expect(await edit(throwError(() => new Error('down')))).toBe('/app/recipes/r1/edit');
  });
});
