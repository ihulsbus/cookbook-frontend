import { Directive, inject } from '@angular/core';
import { Drawer } from 'primeng/drawer';

/** How far a finger moves, in pixels, before it is clear that it swipes. */
const THRESHOLD = 10;
/** How much further a swipe would glide, in pixels for each pixel per millisecond. The same as scrolling on iOS. */
const GLIDE = 499;
/** Only the last part of the movement, in milliseconds, says how fast it was. */
const RECENT = 100;

/** Lets a finger push a drawer back to the left, where it came from. styles.css keeps scrolling up and down possible. */
@Directive({
  selector: 'p-drawer[appSwipeToClose]',
  host: {
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'end($event)',
    '(pointercancel)': 'cancel()',
  },
})
export class SwipeToCloseDirective {
  private readonly drawer = inject(Drawer);

  private panel: HTMLElement | null = null;
  private swiping = false;
  private points: { x: number; time: number }[] = [];
  private startX = 0;

  protected start(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' && event.isPrimary) {
      this.panel = (event.target as Element).closest<HTMLElement>('.p-drawer');
      this.startX = event.clientX;
      this.points = [{ x: event.clientX, time: event.timeStamp }];
    }
  }

  protected move(event: PointerEvent): void {
    if (!this.panel || !event.isPrimary) {
      return;
    }
    if (!this.swiping && this.startX - event.clientX > THRESHOLD) {
      this.swiping = true;
      this.startX = event.clientX; // so that the drawer does not jump
      this.panel.setPointerCapture(event.pointerId);
      this.panel.style.transition = 'none';
    }
    if (this.swiping) {
      this.points = [...this.points.filter(({ time }) => event.timeStamp - time < RECENT), { x: event.clientX, time: event.timeStamp }];
      this.panel.style.transform = `translateX(${this.offset(event)}px)`;
    }
  }

  protected end(event: PointerEvent): void {
    const { panel, swiping } = this;
    if (panel && swiping && event.isPrimary) {
      const first = this.points.find(({ time }) => event.timeStamp - time < RECENT);
      const speed = first && event.timeStamp > first.time ? (event.clientX - first.x) / (event.timeStamp - first.time) : 0;
      if (this.offset(event) + speed * GLIDE < -panel.offsetWidth / 2) {
        this.panel = null;
        this.swiping = false;
        this.drawer.close(event); // continues from where the finger left it
        return;
      }
    }
    this.cancel();
  }

  /** Puts the drawer back. */
  protected cancel(): void {
    if (this.panel && this.swiping) {
      this.panel.style.transition = '';
      this.panel.style.transform = '';
    }
    this.panel = null;
    this.swiping = false;
  }

  private offset({ clientX }: PointerEvent): number {
    return Math.min(0, clientX - this.startX);
  }
}
