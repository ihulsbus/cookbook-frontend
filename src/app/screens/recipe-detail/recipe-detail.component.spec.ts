import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { BffService, RecipeService } from '../../lib/api-client';
import { RecipeDetailComponent } from './recipe-detail.component';

describe('RecipeDetailComponent', () => {
  it('names the recipe in the title, and its difficulty in words', () => {
    const recipe = {
      id: 'r1', name: 'Soup', description: 'Hot', serving_count: 2, warnings: [], images: [], ingredients: [], instructions: [],
      permissions: { canEdit: false, canShare: false, canDelete: false },
      metadata: { categories: [], tags: [], difficulty_level: { id: 'd2', level: 2 } },
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        MessageService,
        { provide: RecipeService, useValue: {} },
        { provide: BffService, useValue: { getFullRecipe: () => of(recipe) } },
      ],
    });
    const fixture = TestBed.createComponent(RecipeDetailComponent);
    fixture.componentRef.setInput('id', 'r1');
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();

    expect(TestBed.inject(Title).getTitle()).toBe('Soup – Gourmedy');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Easy');
  });
});
