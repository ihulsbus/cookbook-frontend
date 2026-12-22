import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it.each([
    ['the reason for a refused request', new HttpErrorResponse({ status: 409, error: { error: 'in use' } }), 'in use'],
    ['the fallback for a server error', new HttpErrorResponse({ status: 500, error: { error: 'pq: secret detail' } }), 'fallback'],
    ['the fallback without a reason', new HttpErrorResponse({ status: 404, error: null }), 'fallback'],
    ['the fallback without a connection', new HttpErrorResponse({ status: 0 }), 'fallback'],
    ['the fallback for any other error', new Error('boom'), 'fallback'],
  ])('shows %s', (_, error, expected) => {
    expect(apiErrorMessage(error, 'fallback')).toBe(expected);
  });
});
