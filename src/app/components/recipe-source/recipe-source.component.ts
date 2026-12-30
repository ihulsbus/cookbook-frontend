import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RecipeSource } from '../../lib/api-client';
import { sourceLink } from '../../lib/recipe-source';

/** One line that says where a recipe comes from. */
@Component({
  selector: 'app-recipe-source',
  templateUrl: './recipe-source.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class RecipeSourceComponent {
  readonly source = input.required<RecipeSource>();

  protected readonly link = computed(() => sourceLink(this.source()));
  /** A website does not need a title. */
  protected readonly title = computed(() => this.source().title || hostname(this.source().url));
  /** Titles of publications are in italics. */
  protected readonly published = computed(() => ['book', 'magazine'].includes(this.source().type));
  protected readonly details = computed(() => {
    const { author, issue, page } = this.source();
    return [author, issue, page && `p. ${page}`].filter(Boolean).map(detail => `, ${detail}`).join('');
  });
}

function hostname(url = ''): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : url;
}
