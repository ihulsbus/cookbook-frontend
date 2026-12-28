import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { catchError, debounceTime, map, Observable, of, Subject } from 'rxjs';
import { Category, CategoryService, Tag, TagService } from '../../lib/api-client';
import { fetchAllPages } from '../../lib/pagination';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { sortByName } from '../../lib/sort-by-name';

/** What to browse for. The category and tag are IDs. */
export interface RecipeFilter {
  q?: string;
  category?: string;
  tag?: string;
}

@Component({
  selector: 'app-filtering-sidebar',
  templateUrl: './filtering-sidebar.component.html',
  imports: [ButtonModule, DrawerModule, FormsModule, IconFieldModule, InputIconModule, InputTextModule, NgTemplateOutlet, ReturnFocusDirective, SelectModule],
})
export class FilteringSidebarComponent {
  private readonly categoryService = inject(CategoryService);
  private readonly messages = inject(MessageService);
  private readonly tagService = inject(TagService);

  readonly filter = input.required<RecipeFilter>();
  readonly filterChange = output<RecipeFilter>();

  protected readonly drawerVisible = signal(false);

  protected readonly categories = toSignal(
    fetchAllPages<Category>((page, limit) => this.categoryService.getAllCategory(page, limit)).pipe(map(sortByName), catchError(() => this.loadFailed('categories'))),
    { initialValue: [] },
  );
  protected readonly tags = toSignal(
    fetchAllPages<Tag>((page, limit) => this.tagService.getAllTags(page, limit)).pipe(map(sortByName), catchError(() => this.loadFailed('tags'))),
    { initialValue: [] },
  );

  protected readonly searchText = new Subject<string>();

  constructor() {
    this.searchText.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(q => this.change({ q: q.trim() }));
  }

  /** Browsing still works without the options of a filter, so this only warns. */
  private loadFailed(name: string): Observable<never[]> {
    this.messages.add({ severity: 'warn', summary: 'Filters incomplete', detail: `The ${name} could not be loaded` });
    return of([]);
  }

  protected change(change: RecipeFilter): void {
    this.filterChange.emit({ ...this.filter(), ...change });
  }
}
