import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RecipeCard } from '../../lib/api-client';
import { RecipesGridComponent } from './recipe-grid.component';

describe('RecipesGridComponent', () => {
  function text(card: Partial<RecipeCard>): string {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(RecipesGridComponent);
    fixture.componentRef.setInput('recipes', [{ id: 'r1', name: 'Soup', tags: [], owner_display_name: 'Alice', shared: false, ...card }]);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('names the owner', () => {
    const card = text({});
    expect(card).toContain('Alice');
    expect(card).not.toContain('Shared');
  });

  it('says who shared a recipe', () => {
    expect(text({ shared: true })).toContain('Shared by Alice');
  });

  it('says that a recipe is shared when the name of the owner is unknown', () => {
    expect(text({ shared: true, owner_display_name: '' })).toContain('Shared with you');
  });
});
