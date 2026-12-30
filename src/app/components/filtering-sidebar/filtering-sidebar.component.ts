import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { debounceTime, Subject } from 'rxjs';
import { LoadErrorComponent } from '../load-error/load-error.component';
import { Category, CategoryService, Tag, TagService } from '../../lib/api-client';
import { Catalog } from '../../lib/catalog';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { sortByName } from '../../lib/sort-by-name';
import { SwipeToCloseDirective } from '../../lib/swipe-to-close.directive';

/** What to browse for. The category and tag are IDs. */
export interface RecipeFilter {
  q?: string;
  category?: string;
  tag?: string;
}

@Component({
  selector: 'app-filtering-sidebar',
  templateUrl: './filtering-sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DrawerModule, FormsModule, IconFieldModule, InputIconModule, InputTextModule, LoadErrorComponent, NgTemplateOutlet, ReturnFocusDirective, SelectModule, SwipeToCloseDirective],
})
export class FilteringSidebarComponent {
  private readonly categoryService = inject(CategoryService);
  private readonly tagService = inject(TagService);

  readonly filter = input.required<RecipeFilter>();
  readonly filterChange = output<RecipeFilter>();

  protected readonly drawerVisible = signal(false);
  /** How many filters are on, because phones do not show which. */
  protected readonly chosen = computed(() => [this.filter().category, this.filter().tag].filter(Boolean).length);

  private readonly categoryCatalog = new Catalog<Category>('categories', (page, limit) => this.categoryService.getAllCategory(page, limit), inject(DestroyRef));
  private readonly tagCatalog = new Catalog<Tag>('tags', (page, limit) => this.tagService.getAllTags(page, limit), inject(DestroyRef));
  protected readonly categories = computed(() => sortByName(this.categoryCatalog.items()));
  protected readonly tags = computed(() => sortByName(this.tagCatalog.items()));
  protected readonly loadError = computed(() => Catalog.error([this.categoryCatalog, this.tagCatalog]));

  protected readonly searchText = new Subject<string>();

  constructor() {
    this.searchText.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(q => this.change({ q: q.trim() }));
  }

  protected load(): void {
    Catalog.retry([this.categoryCatalog, this.tagCatalog]);
  }

  protected change(change: RecipeFilter): void {
    this.filterChange.emit({ ...this.filter(), ...change });
  }
}
