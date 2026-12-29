import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DialogModule } from 'primeng/dialog';
import { ReturnFocusDirective, LastUsedElement } from './return-focus.directive';

@Component({
  selector: 'app-root',
  template: `
    <main tabindex="-1">
      <button id="open"><i>Open</i></button>
      <p>Text</p>
      <div class="p-dialog-mask"><button id="inside">Inside</button></div>
      <p-dialog />
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DialogModule, ReturnFocusDirective],
})
class PageComponent {}

describe('ReturnFocusDirective', () => {
  function open() {
    TestBed.inject(LastUsedElement);
    const fixture = TestBed.createComponent(PageComponent);
    // Angular's tests use a <div> as the host.
    const root = document.createElement('app-root');
    document.body.append(root);
    root.append(fixture.nativeElement);
    fixture.detectChanges();
    const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
    const close = () => fixture.debugElement.children[0].children.at(-1)!.triggerEventHandler('onHide', {});
    return { find, close };
  }

  afterEach(() => document.querySelector('app-root')?.remove());

  it('goes back to the button that opened the dialog, also if the browser did not focus it', () => {
    const { find, close } = open();
    find('#open i').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    find('p').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    find('#inside').focus();

    close();

    expect(document.activeElement).toBe(find('#open'));
  });

  it('goes to the start of the page when the button is gone', () => {
    const { find, close } = open();
    find('#open').focus();
    find('#open').remove();

    close();

    expect(document.activeElement).toBe(find('main'));
  });
});
