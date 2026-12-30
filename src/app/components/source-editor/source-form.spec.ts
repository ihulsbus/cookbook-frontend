import { RecipeSource } from '../../lib/api-client';
import { sourceForm, toSource } from './source-form';

const book: RecipeSource = { type: 'book', title: 'Pies', author: 'A. Baker', isbn: '9780306406157', page: '112' };

describe('sourceForm', () => {
  it('sends back what was loaded, without the link to the shop', () => {
    const form = sourceForm({ ...book, book_url: 'https://shop.nl' });
    expect(form.valid).toBe(true);
    expect(toSource(form)).toEqual(book);
  });

  it.each([null, undefined])('accepts a recipe without a source (%s)', source => {
    const form = sourceForm(source);
    expect(form.valid).toBe(true);
    expect(toSource(form)).toBeNull();
  });

  it('clears the fields that another type does not have', () => {
    const form = sourceForm(book);
    form.controls.type.setValue('magazine');
    expect(toSource(form)).toEqual({ type: 'magazine', title: 'Pies', author: 'A. Baker', page: '112' });

    form.controls.type.setValue('book');
    expect(form.controls.isbn.value).toBe('');

    form.controls.type.setValue('own');
    expect(toSource(form)).toEqual({ type: 'own' });
    form.controls.type.setValue(null);
    expect(form.valid).toBe(true);
    expect(toSource(form)).toBeNull();
  });

  it.each([
    ['website', 'url'],
    ['book', 'title'],
    ['magazine', 'title'],
    ['other', 'title'],
  ] as const)('needs for a %s the %s, and does not complain about it at once', (type, field) => {
    const form = sourceForm(null);
    form.controls.type.setValue(type);
    expect(form.controls[field].touched).toBe(false);
    expect(form.valid).toBe(false);

    form.controls[field].setValue(field === 'url' ? 'https://example.com' : 'Pies');
    expect(form.valid).toBe(true);
  });

  it('refuses a wrong ISBN and an unsafe link', () => {
    const form = sourceForm(book);
    form.controls.isbn.setValue('0-306-40615-3');
    expect(form.valid).toBe(false);
    form.controls.isbn.setValue('');
    form.controls.url.setValue('javascript:alert(1)');
    expect(form.valid).toBe(false);
  });
});
