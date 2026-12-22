import { Component, input } from '@angular/core';
import { RecipeIngredientLine } from '../../lib/api-client';

@Component({
  selector: 'app-ingredient-list',
  templateUrl: './ingredient-list.component.html',
})
export class IngredientListComponent {
  readonly ingredients = input.required<RecipeIngredientLine[]>();
}
