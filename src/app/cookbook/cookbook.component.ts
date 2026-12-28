import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { MessageService, ToastMessageOptions } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { filter } from 'rxjs';
import { HeaderComponent } from '../components/header/header.component';
import { TabBarComponent } from '../components/tab-bar/tab-bar.component';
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
  host: { class: 'flex h-full flex-col' },
})
export class CookbookComponent {
  private readonly messages = inject(MessageService);
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');

  constructor() {
    // The header stays put and <main> scrolls, which the router's own scroll handling does not cover.
    inject(Router).events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.main()?.nativeElement.scrollTo(0, 0));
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
