import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { BffService, RecipeService } from '../../lib/api-client';
import { RecipeDetailComponent } from './recipe-detail.component';

describe('RecipeDetailComponent', () => {
  it('names the recipe in the title, and its difficulty in words', () => {
    const recipe = {
      id: 'r1', name: 'Soup', description: 'Hot', serving_count: 2, warnings: [], images: [], ingredients: [], instructions: [], allergens: { recipe_id: 'r1', contains: [], unknown: [], unknown_ingredient_ids: [] },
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

  describe('servings', () => {
    let harness: RouterTestingHarness;

    async function open(address: string, servingCount = 4): Promise<HTMLElement> {
      const recipe = {
        id: 'r1', name: 'Bread', description: 'Fresh', serving_count: servingCount, warnings: [], images: [], instructions: [], allergens: { recipe_id: 'r1', contains: [], unknown: [], unknown_ingredient_ids: [] },
        ingredients: [{ ingredient_id: 'i1', name: 'Flour', quantity: '500', unit_short_name: 'g' }],
        permissions: { canEdit: false, canShare: false, canDelete: false },
      };
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'recipes/:id', component: RecipeDetailComponent }], withComponentInputBinding()),
          MessageService,
          { provide: RecipeService, useValue: {} },
          { provide: BffService, useValue: { getFullRecipe: () => of(recipe) } },
        ],
      });
      harness = await RouterTestingHarness.create(address);
      harness.detectChanges();
      return harness.routeNativeElement as HTMLElement;
    }

    async function click(page: HTMLElement, name: string): Promise<void> {
      page.querySelector<HTMLElement>(`button[aria-label="${name}"]`)?.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    }

    function shown(page: HTMLElement): string {
      const [servings, amount] = ['[role=group] span[aria-live]', 'app-ingredient-list li span:last-child'].map(selector => page.querySelector(selector)?.textContent.trim());
      return `${servings}: ${amount}`;
    }

    it('scales the amounts, keeps the choice in the address, and resets both', async () => {
      const page = await open('/recipes/r1');
      const router = TestBed.inject(Router);
      expect(shown(page)).toBe('4 servings: 500 g');
      expect(page.textContent).not.toContain('Scaled from');

      await click(page, 'Fewer servings');
      await click(page, 'Fewer servings');
      expect(shown(page)).toBe('2 servings: 250 g');
      expect(router.url).toBe('/recipes/r1?servings=2');
      expect(page.textContent).toContain('Scaled from 4 servings. Cooking times and pan size may differ.');

      await click(page, 'Reset servings');
      expect(shown(page)).toBe('4 servings: 500 g');
      expect(router.url).toBe('/recipes/r1');
    });

    it('stops at 1 serving', async () => {
      const page = await open('/recipes/r1?servings=1');
      expect(shown(page)).toBe('1 serving: 125 g');
      expect(page.querySelector<HTMLButtonElement>('button[aria-label="Fewer servings"]')?.disabled).toBe(true);
    });

    it.each(['0', '-2', '1.5', 'two', '', '99999999999999999999'])('ignores "%s" servings in the address', async servings => {
      expect(shown(await open(`/recipes/r1?servings=${servings}`))).toBe('4 servings: 500 g');
    });

    it('shows a recipe that was saved with 0 servings', async () => {
      expect(shown(await open('/recipes/r1', 0))).toBe('1 serving: 500 g');
    });
  });
});
