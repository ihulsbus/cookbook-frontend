import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { RecipeIngredientLine } from '../../lib/api-client';
import { amountText, groupBySection } from '../../lib/ingredient-sections';

@Component({
  selector: 'app-ingredient-list',
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './ingredient-list.component.html',
})
export class IngredientListComponent {
  readonly ingredients = input.required<RecipeIngredientLine[]>();

  protected readonly sections = computed(() => groupBySection(this.ingredients()).filter(({ lines }) => lines.length));
  protected readonly amountText = amountText;
}
