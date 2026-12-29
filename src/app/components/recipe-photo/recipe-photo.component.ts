import { Component, computed, input, linkedSignal, ChangeDetectionStrategy } from '@angular/core';

/** Soft food colors, for recipes without a photo. */
const TINTS = [
  'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
  'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
];

/** The photo of a recipe, or its initial on a soft color if there is none or it fails to load. */
@Component({
  selector: 'app-recipe-photo',
  template: `
    @if (src(); as src) {
      <img [src]="src" [alt]="alt()" class="size-full object-cover" (error)="this.src.set(undefined)">
    } @else {
      <div class="flex size-full items-center justify-center text-7xl font-semibold select-none {{ tint() }}" aria-hidden="true">{{ initial() }}</div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'block overflow-hidden' },
})
export class RecipePhotoComponent {
  readonly url = input<string | undefined>();
  readonly name = input.required<string>();
  /** Empty where the name of the recipe is next to the photo. */
  readonly alt = input('');

  protected readonly src = linkedSignal(() => this.url() || undefined);
  private readonly characters = computed(() => [...this.name().trim()]);
  protected readonly initial = computed(() => this.characters()[0]?.toUpperCase() ?? '');
  /** The same recipe always gets the same color. */
  protected readonly tint = computed(() => TINTS[this.characters().reduce((sum, character) => sum + character.charCodeAt(0), 0) % TINTS.length]);
}
