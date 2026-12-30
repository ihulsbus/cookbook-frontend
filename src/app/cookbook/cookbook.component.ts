import { afterNextRender, ChangeDetectorRef, Component, ElementRef, inject, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MessageService, ToastMessageOptions } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { HeaderComponent } from '../components/header/header.component';
import { TabBarComponent } from '../components/tab-bar/tab-bar.component';
import { PagePositionService } from '../lib/page-position.service';
import { LastUsedElement } from '../lib/return-focus.directive';
import { ToastAction } from '../lib/toast-action';

const ICONS: Record<string, string> = {
  success: 'pi-check',
  warn: 'pi-exclamation-triangle',
  error: 'pi-times-circle',
};

@Component({
  selector: 'app-cookbook',
  templateUrl: './cookbook.component.html',
  imports: [ButtonModule, HeaderComponent, RouterOutlet, TabBarComponent, ToastModule],
  // PrimeNG handles Escape outside Angular, so a dialog would only close at the next unrelated update.
  // Listening here as well makes Angular update the page.
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex h-full flex-col', '(document:keydown.escape)': 'update()' },
})
export class CookbookComponent {
  private readonly messages = inject(MessageService);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    inject(LastUsedElement); // listens from the start
    const position = inject(PagePositionService);
    afterNextRender(() => position.attach(this.main().nativeElement));
  }

  protected update(): void {
    setTimeout(() => this.changes.markForCheck()); // after PrimeNG, which gets the key last
  }

  protected icon({ severity }: ToastMessageOptions): string {
    return ICONS[severity ?? ''] ?? 'pi-info-circle';
  }

  protected action({ data }: ToastMessageOptions): ToastAction | undefined {
    return data as ToastAction | undefined;
  }

  protected run(action: ToastAction): void {
    this.messages.clear();
    action.run();
  }
}
