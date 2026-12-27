import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { UnhandledErrorHandler } from './unhandled-error-handler';

describe('UnhandledErrorHandler', () => {
  const add = vi.fn();

  function handle(error: unknown) {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({ providers: [UnhandledErrorHandler, { provide: MessageService, useValue: { add } }] });
    TestBed.inject(UnhandledErrorHandler).handleError(error);
    expect(console.error).toHaveBeenCalled();
  }

  beforeEach(() => add.mockReset());

  it.each([
    ['a refused request', new HttpErrorResponse({ status: 409, error: { error: 'in use' } }), 'in use'],
    ['a server error', new HttpErrorResponse({ status: 502 }), 'Something went wrong. Try again later.'],
    ['a request in a promise', { rejection: new HttpErrorResponse({ status: 409, error: { error: 'in use' } }) }, 'in use'],
  ])('shows %s', (_, error, detail) => {
    handle(error);
    expect(add).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ severity: 'error', detail }));
  });

  it('only logs other errors', () => {
    handle(new Error('a bug'));
    expect(add).not.toHaveBeenCalled();
  });
});
