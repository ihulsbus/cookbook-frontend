import { Directive, linkedSignal, input } from '@angular/core';

const PLACEHOLDER = 'assets/images/placeholder.png';

/** Shows an image URL from the API, or a placeholder if it is empty or fails to load. */
@Directive({
  selector: 'img[appImage]',
  host: {
    '[src]': 'src()',
    '(error)': 'src.set(placeholder)',
  },
})
export class ImageFallbackDirective {
  readonly appImage = input<string | undefined>();

  protected readonly placeholder = PLACEHOLDER;
  protected readonly src = linkedSignal(() => this.appImage() || PLACEHOLDER);
}
