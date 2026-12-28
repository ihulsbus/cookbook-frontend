import { TestBed } from '@angular/core/testing';
import { LoadErrorComponent } from './load-error.component';

it('tries again, and keeps the focus on the page', () => {
  const fixture = TestBed.createComponent(LoadErrorComponent);
  fixture.componentRef.setInput('message', 'The units could not be loaded.');
  const main = document.createElement('main');
  main.tabIndex = -1;
  main.append(fixture.nativeElement);
  document.body.append(main);
  const retry = vi.fn();
  fixture.componentInstance.retry.subscribe(retry);
  fixture.detectChanges();
  expect(main.textContent).toContain('The units could not be loaded.');

  main.querySelector('button')!.click();

  expect(retry).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(main);
  main.remove();
});
