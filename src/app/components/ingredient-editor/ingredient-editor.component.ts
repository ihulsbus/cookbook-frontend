import { Component, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Ingredient, IngredientService, RecipeIngredientLine, Unit, UnitService } from '../../lib/api-client';
import { fetchAllPages } from '../../lib/pagination';
import { sortByName } from '../../lib/sort-by-name';
import { CreateIngredientComponent } from '../create-ingredient/create-ingredient.component';

interface LineForm {
  /** The line being edited, or null for a new one. */
  original: RecipeIngredientLine | null;
  ingredientId: string | null;
  quantity: number | null;
  unitId: string | null;
}

@Component({
  selector: 'app-ingredient-editor',
  templateUrl: './ingredient-editor.component.html',
  imports: [ButtonModule, CreateIngredientComponent, DialogModule, FormsModule, InputNumberModule, SelectModule, TableModule],
})
export class IngredientEditorComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly unitService = inject(UnitService);

  readonly ingredients = model.required<RecipeIngredientLine[]>();

  protected readonly catalog = signal<Ingredient[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly catalogFailed = signal(false);

  protected form: LineForm = { original: null, ingredientId: null, quantity: null, unitId: null };
  protected formVisible = false;
  protected selected: RecipeIngredientLine[] = [];
  /** Lines waiting for the user to confirm their removal. */
  protected removing: RecipeIngredientLine[] = [];

  constructor() {
    this.loadCatalog();
    fetchAllPages<Unit>((page, limit) => this.unitService.getAllUnits(page, limit)).subscribe({
      next: units => this.units.set(units),
      error: () => this.catalogFailed.set(true),
    });
  }

  protected loadCatalog(): void {
    fetchAllPages<Ingredient>((page, limit) => this.ingredientService.getAllIngredient(page, limit)).subscribe({
      next: ingredients => this.catalog.set(sortByName(ingredients)),
      error: () => this.catalogFailed.set(true),
    });
  }

  protected openForm(line: RecipeIngredientLine | null): void {
    this.form = {
      original: line,
      ingredientId: line?.ingredient_id ?? null,
      quantity: line ? Number(line.quantity) : null,
      unitId: line?.unit_id ?? null,
    };
    this.formVisible = true;
  }

  /** A recipe can hold an ingredient only once. */
  protected get duplicate(): boolean {
    return this.ingredients().some(line => line !== this.form.original && line.ingredient_id === this.form.ingredientId);
  }

  protected saveLine(): void {
    const { original, ingredientId, quantity, unitId } = this.form;
    if (!ingredientId || !unitId || quantity === null || this.duplicate) {
      return;
    }
    const unit = this.units().find(({ id }) => id === unitId);
    const line: RecipeIngredientLine = {
      ...original, // keeps the note and the optional flag
      ingredient_id: ingredientId,
      name: this.catalog().find(({ id }) => id === ingredientId)?.name,
      quantity: String(quantity),
      unit_id: unitId,
      unit_name: unit?.full_name,
      unit_short_name: unit?.short_name,
    };
    this.ingredients.update(lines => (original ? lines.map(other => (other === original ? line : other)) : [...lines, line]));
    this.selected = [];
    this.formVisible = false;
  }

  protected removeLines(): void {
    this.ingredients.update(lines => lines.filter(line => !this.removing.includes(line)));
    this.selected = [];
    this.removing = [];
  }
}
