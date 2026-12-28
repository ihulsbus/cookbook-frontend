import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecipePhotoComponent } from './recipe-photo.component';

describe('RecipePhotoComponent', () => {
  function create(name: string, url?: string): { fixture: ComponentFixture<RecipePhotoComponent>; element: HTMLElement } {
    const fixture = TestBed.createComponent(RecipePhotoComponent);
    fixture.componentRef.setInput('name', name);
    fixture.componentRef.setInput('url', url);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('shows the photo', () => {
    const { element } = create('Soup', 'soup.jpg');
    expect(element.querySelector('img')?.getAttribute('src')).toBe('soup.jpg');
  });

  it('shows the initial of a recipe without a photo, also when that is an accented letter or an emoji', () => {
    expect(create(' éclair').element.textContent.trim()).toBe('É');
    expect(create('🍕 night').element.textContent.trim()).toBe('🍕');
    expect(create('').element.textContent.trim()).toBe('');
  });

  it('shows the initial when the photo fails to load, until there is another photo', () => {
    const { fixture, element } = create('Soup', 'missing.jpg');
    element.querySelector('img')?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.textContent.trim()).toBe('S');

    fixture.componentRef.setInput('url', 'soup.jpg');
    fixture.detectChanges();
    expect(element.querySelector('img')?.getAttribute('src')).toBe('soup.jpg');
  });
});
