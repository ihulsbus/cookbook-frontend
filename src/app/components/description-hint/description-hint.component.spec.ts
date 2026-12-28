import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { descriptionValidators } from '../../lib/form-validators';
import { DescriptionHintComponent } from './description-hint.component';

describe('DescriptionHintComponent', () => {
  function hint(text: string, touched = false): string {
    const control = new FormControl(text, { nonNullable: true, validators: descriptionValidators });
    if (touched) {
      control.markAsTouched();
    }
    const fixture = TestBed.createComponent(DescriptionHintComponent);
    fixture.componentRef.setInput('control', control);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent.replace(/\s+/g, ' ').trim();
  }

  it.each([
    ['nothing for a short text', 'x'.repeat(1799), ''],
    ['the length close to the limit', 'x'.repeat(1800), '1,800 / 2,000'],
    ['no error at the limit', 'x'.repeat(2000), '2,000 / 2,000'],
    ['an error at once when the text is too long', 'x'.repeat(2001), 'Use at most 2,000 characters. 2,001 / 2,000'],
    ['nothing for an empty field that was not visited', '', ''],
  ])('shows %s', (_, text, expected) => {
    expect(hint(text)).toBe(expected);
  });

  it('asks for a description once the field was visited', () => {
    expect(hint(' ', true)).toBe('Description is required.');
  });
});
