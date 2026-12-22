import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { filter } from 'rxjs';
import { HeaderComponent } from '../components/header/header.component';

@Component({
  selector: 'app-cookbook',
  templateUrl: './cookbook.component.html',
  providers: [MessageService],
  imports: [HeaderComponent, RouterOutlet, ToastModule],
  host: { class: 'flex h-full flex-col' },
})
export class CookbookComponent {
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');

  constructor() {
    // The header stays put and <main> scrolls, which the router's own scroll handling does not cover.
    inject(Router).events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.main()?.nativeElement.scrollTo(0, 0));
  }
}
