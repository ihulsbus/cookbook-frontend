import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DrawerModule } from 'primeng/drawer';
import { SwipeToCloseDirective } from './swipe-to-close.directive';

@Component({
  template: '<p-drawer appSwipeToClose [(visible)]="visible"><p>Filters</p></p-drawer>',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DrawerModule, SwipeToCloseDirective],
})
class HostComponent {
  visible = true;
}

describe('SwipeToCloseDirective', () => {
  function open() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const panel = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.p-drawer')!;
    panel.setPointerCapture = vi.fn();
    Object.defineProperty(panel, 'offsetWidth', { value: 320 });
    const send = (type: string, clientX: number, timeStamp: number, pointerType = 'touch') => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
      Object.defineProperties(event, { timeStamp: { value: timeStamp }, pointerType: { value: pointerType }, isPrimary: { value: true }, pointerId: { value: 1 } });
      panel.querySelector('p')!.dispatchEvent(event);
    };
    return { host: fixture.componentInstance, panel, send };
  }

  it('follows the finger, and closes after more than half of its width', () => {
    const { host, panel, send } = open();
    send('pointerdown', 300, 0);
    send('pointermove', 295, 20);
    expect(panel.style.transform).toBe('');
    send('pointermove', 280, 40);
    send('pointermove', 100, 500);
    expect(panel.style.transform).toBe('translateX(-180px)');
    send('pointerup', 100, 900);
    expect(host.visible).toBe(false);
    expect(panel.style.transform).toBe('translateX(-180px)');
  });

  it('closes after a short but fast swipe', () => {
    const { host, send } = open();
    send('pointerdown', 300, 0);
    send('pointermove', 280, 20);
    send('pointermove', 230, 60);
    send('pointerup', 230, 65);
    expect(host.visible).toBe(false);
  });

  it('goes back after a short and slow swipe, or one that is taken over by scrolling', () => {
    const { host, panel, send } = open();
    for (const last of ['pointerup', 'pointercancel']) {
      send('pointerdown', 300, 0);
      send('pointermove', 280, 100);
      send('pointermove', 230, 600);
      expect(panel.style.transform).toBe('translateX(-50px)');
      send(last, 230, 1000);
      expect(panel.style.transform).toBe('');
    }
    expect(host.visible).toBe(true);
  });

  it('leaves the mouse alone, so that text can be selected', () => {
    const { host, panel, send } = open();
    send('pointerdown', 300, 0, 'mouse');
    send('pointermove', 100, 20, 'mouse');
    send('pointerup', 100, 30, 'mouse');
    expect(panel.style.transform).toBe('');
    expect(host.visible).toBe(true);
  });
});
