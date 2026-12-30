import { FormControl } from '@angular/forms';
import { isbn, sourceLink, webUrl } from './recipe-source';

const control = (value: string) => new FormControl(value, { nonNullable: true });

describe('webUrl', () => {
  it.each(['', 'https://example.com/a?b=c', ' HTTP://example.com '])('accepts "%s"', url => {
    expect(webUrl(control(url))).toBeNull();
  });

  it.each(['javascript:alert(1)', 'example.com', '//example.com', 'ftp://example.com', 'https://', 'https:///a', 'https:example.com', 'data:text/html,x'])('refuses "%s"', url => {
    expect(webUrl(control(url))).toEqual({ url: true });
  });
});

describe('isbn', () => {
  it.each(['', '0-306-40615-2', '0 306 40615 2', '080442957x', '978-0-306-40615-7', '9791090636071'])('accepts "%s"', number => {
    expect(isbn(control(number))).toBeNull();
  });

  it.each(['0-306-40615-3', '9780306406158', '4006381333931', '030640615', 'abcdefghij', '-'])('refuses "%s"', number => {
    expect(isbn(control(number))).toEqual({ isbn: true });
  });
});

describe('sourceLink', () => {
  it('prefers the link that was entered over the shop', () => {
    expect(sourceLink({ type: 'book', url: 'https://a.nl', book_url: 'https://shop.nl' })).toBe('https://a.nl');
    expect(sourceLink({ type: 'book', book_url: 'https://shop.nl' })).toBe('https://shop.nl');
    expect(sourceLink({ type: 'book' })).toBeUndefined();
  });
});
