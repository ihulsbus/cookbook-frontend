import { TestBed } from '@angular/core/testing';
import { RecipeSource } from '../../lib/api-client';
import { RecipeSourceComponent } from './recipe-source.component';

describe('RecipeSourceComponent', () => {
  function show(source: RecipeSource) {
    const fixture = TestBed.createComponent(RecipeSourceComponent);
    fixture.componentRef.setInput('source', source);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { text: element.textContent.replace(' (opens in a new tab)', '').replace(/\s+/g, ' ').trim(), link: element.querySelector('a'), italic: element.querySelector('.italic')?.textContent };
  }

  it('links a book to the shop, in a new tab', () => {
    const { text, link, italic } = show({ type: 'book', title: 'Pies', author: 'A. Baker', page: '112', isbn: '9780306406157', book_url: 'https://shop.nl/9780306406157' });
    expect(text).toBe('From: Pies, A. Baker, p. 112');
    expect(italic).toContain('Pies');
    expect(link?.getAttribute('href')).toBe('https://shop.nl/9780306406157');
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer');
  });

  it.each<[RecipeSource, string, string | undefined]>([
    [{ type: 'own' }, 'Own recipe', undefined],
    [{ type: 'website', url: 'https://www.example.com/pie' }, 'From: example.com', 'https://www.example.com/pie'],
    [{ type: 'website', url: 'https://example.com/pie', title: 'Best pie' }, 'From: Best pie', 'https://example.com/pie'],
    [{ type: 'magazine', title: 'Bake', issue: '2026-04', page: '8' }, 'From: Bake, 2026-04, p. 8', undefined],
    [{ type: 'other', title: 'Grandma' }, 'From: Grandma', undefined],
  ])('describes %j', (source, text, href) => {
    const shown = show(source);
    expect(shown.text).toBe(text);
    expect(shown.link?.getAttribute('href')).toBe(href);
  });
});
