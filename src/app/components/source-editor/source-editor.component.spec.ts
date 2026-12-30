import { TestBed } from '@angular/core/testing';
import { SourceEditorComponent } from './source-editor.component';
import { sourceForm } from './source-form';

describe('SourceEditorComponent', () => {
  function create() {
    const form = sourceForm(null);
    const fixture = TestBed.createComponent(SourceEditorComponent);
    fixture.componentRef.setInput('form', form);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { form, fixture, element, labels: () => [...element.querySelectorAll('label')].slice(1).map(label => label.textContent.trim().replace(/\s+/g, ' ')) };
  }

  it('shows only the fields of the chosen type', () => {
    const { form, fixture, labels } = create();
    expect(labels()).toEqual([]);

    form.controls.type.setValue('book');
    fixture.detectChanges();
    expect(labels()).toEqual(['Title', 'Author (optional)', 'ISBN (optional)', 'Page (optional)', 'Link (optional)']);

    form.controls.type.setValue('website');
    fixture.detectChanges();
    expect(labels()).toEqual(['Link', 'Title (optional)', 'Author (optional)']);

    form.controls.type.setValue('own');
    fixture.detectChanges();
    expect(labels()).toEqual([]);
  });

  it('says what is wrong with a field', () => {
    const { form, fixture, element } = create();
    form.controls.type.setValue('book');
    form.controls.isbn.setValue('123');
    form.markAllAsTouched();
    fixture.detectChanges();
    expect(element.querySelector('#source-title-error')?.textContent).toBe('Title is required.');
    expect(element.querySelector('#source-isbn-error')?.textContent).toContain('not a valid ISBN');
    expect(element.querySelector('#source-isbn')?.getAttribute('aria-describedby')).toBe('source-isbn-error');
  });
});
