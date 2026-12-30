import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FieldErrorDirective } from './field-error.directive';
import { FirstErrorService } from './first-error.service';

@Component({
  template: `
    <main>
      <input id="name" [appFieldError]="error()">
      <p id="unit" [appFieldError]="error()"><span role="combobox" aria-expanded="false" aria-controls="list" tabindex="0"></span></p>
      <button id="add">Add</button>
      @if (dialog()) {
        <div class="p-dialog"><input id="inside" aria-invalid="true"></div>
      }
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FieldErrorDirective],
})
class PageComponent {
  readonly error = signal<string | null>('the-error');
  readonly dialog = signal(false);
}

describe('FirstErrorService', () => {
  let element: HTMLElement;

  function open() {
    const fixture = TestBed.createComponent(PageComponent);
    element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    Element.prototype.scrollIntoView ??= vi.fn(); // not in jsdom
    fixture.detectChanges();
    return fixture;
  }

  function focus(fallback?: string): string {
    TestBed.inject(FirstErrorService).focus(fallback);
    TestBed.tick();
    return document.activeElement!.id;
  }

  afterEach(() => element.remove());

  it('links fields to their errors, and goes to the first', () => {
    const { componentInstance: page } = open();
    const unit = element.querySelector('#unit span')!;
    expect(unit.getAttribute('aria-describedby')).toBe('the-error');
    expect(unit.getAttribute('aria-invalid')).toBe('true');
    expect(focus()).toBe('name');

    page.error.set(null);
    TestBed.tick();
    expect(unit.hasAttribute('aria-describedby')).toBe(false);
    expect(unit.hasAttribute('aria-invalid')).toBe(false);
    expect(focus('#add')).toBe('add');
  });

  it('looks in the open dialog first', () => {
    open().componentInstance.dialog.set(true);
    TestBed.tick();
    expect(focus()).toBe('inside');
  });
});
