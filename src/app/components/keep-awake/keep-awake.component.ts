import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { fromEvent, merge } from 'rxjs';

const STORAGE_KEY = 'keep-awake';

/** A switch that keeps the screen on for as long as this component is shown. Remembers the choice in this browser. */
@Component({
  selector: 'app-keep-awake',
  templateUrl: './keep-awake.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, ToggleSwitchModule],
})
export class KeepAwakeComponent {
  private readonly document = inject(DOCUMENT);
  private readonly messages = inject(MessageService);
  private readonly changes = inject(ChangeDetectorRef);

  protected readonly supported = 'wakeLock' in navigator;
  protected readonly on = new FormControl(localStorage.getItem(STORAGE_KEY) === 'true', { nonNullable: true });

  private lock?: WakeLockSentinel;
  private requesting = false;
  /** Whether the browser said no before the user touched the page, which Safari does after a reload. */
  private waitingForTap = false;
  /** How often the page was hidden, which ends the lock and any request for it. */
  private timesHidden = 0;
  private destroyed = false;

  constructor() {
    if (!this.supported) {
      return;
    }
    this.on.valueChanges.pipe(takeUntilDestroyed()).subscribe(on => this.choose(on));
    fromEvent(this.document, 'visibilitychange').pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.document.hidden) {
        this.timesHidden++;
      } else {
        void this.hold();
      }
    });
    merge(fromEvent(this.document, 'click'), fromEvent(this.document, 'keydown')).pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.waitingForTap) {
        void this.hold(true);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.release();
    });
    void this.hold();
  }

  private choose(on: boolean): void {
    localStorage.setItem(STORAGE_KEY, String(on));
    if (on) {
      void this.hold(true);
    } else {
      this.release();
    }
  }

  /** Asks the browser to keep the screen on, if that is needed. `tapped` is for when the user has just done something. */
  private async hold(tapped = false): Promise<void> {
    if (this.requesting || !this.needed()) {
      return;
    }
    this.requesting = true;
    this.waitingForTap = false;
    const timesHidden = this.timesHidden;
    let refused = false;
    try {
      this.lock = await navigator.wakeLock.request('screen');
    } catch {
      refused = true;
    }
    this.requesting = false;

    if (!this.wanted()) {
      // The user left or changed their mind in the meantime.
      this.release();
    } else if (timesHidden !== this.timesHidden) {
      // Says nothing about now.
      await this.hold();
    } else if (refused && tapped) {
      this.giveUp();
    } else {
      this.waitingForTap = refused;
    }
  }

  /** Leaves the stored choice as it is, so that the next recipe tries again. */
  private giveUp(): void {
    // A refusal can come before the switch is drawn as on, and would then not be seen as a change.
    this.changes.detectChanges();
    this.on.setValue(false, { emitEvent: false });
    this.messages.add({ severity: 'warn', summary: 'Screen not kept on', detail: "Your device doesn't allow keeping the screen on right now." });
  }

  private release(): void {
    this.waitingForTap = false;
    void this.lock?.release();
    this.lock = undefined;
  }

  private wanted(): boolean {
    return this.on.value && !this.destroyed;
  }

  private needed(): boolean {
    return this.wanted() && !this.document.hidden && (!this.lock || this.lock.released);
  }
}
