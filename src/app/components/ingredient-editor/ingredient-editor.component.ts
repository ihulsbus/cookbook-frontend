import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { afterNextRender, Component, ElementRef, inject, Injector, model, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Ingredient, IngredientService, RecipeIngredientLine, Unit, UnitService } from '../../lib/api-client';
import { fetchAllPages } from '../../lib/pagination';
import { sortByName } from '../../lib/sort-by-name';
import { CreateIngredientComponent } from '../create-ingredient/create-ingredient.component';

/** The database keeps 4 decimals and 8 digits before them. */
const DECIMALS = 4;
const MIN_QUANTITY = 0.0001;
const MAX_QUANTITY = 99_999_999;

@Component({
  selector: 'app-ingredient-editor',
  templateUrl: './ingredient-editor.component.html',
  imports: [ButtonModule, CheckboxModule, CreateIngredientComponent, DialogModule, DragDropModule, InputNumberModule, InputTextModule, ReactiveFormsModule, SelectModule, TableModule],
})
export class IngredientEditorComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly unitService = inject(UnitService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly ingredients = model.required<RecipeIngredientLine[]>();

  protected readonly catalog = signal<Ingredient[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly catalogFailed = signal(false);

  /** The line being edited, or null for a new one. */
  protected original: RecipeIngredientLine | null = null;
  protected readonly form = new FormGroup({
    ingredientId: new FormControl<string | null>(null, [Validators.required, control => this.notInRecipe(control)]),
    quantity: new FormControl<number | null>(null, [Validators.required, Validators.min(MIN_QUANTITY)]),
    unitId: new FormControl<string | null>(null, Validators.required),
    note: new FormControl('', { nonNullable: true }),
    optional: new FormControl(false, { nonNullable: true }),
  });
  protected readonly decimals = DECIMALS;
  protected readonly maxQuantity = MAX_QUANTITY;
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
    this.original = line;
    this.form.reset({
      ingredientId: line?.ingredient_id ?? null,
      quantity: line ? Number(line.quantity) : null,
      unitId: line?.unit_id ?? null,
      note: line?.note ?? '',
      optional: line?.optional ?? false,
    });
    this.formVisible = true;
  }

  /** A recipe can hold an ingredient only once. */
  private notInRecipe({ value }: AbstractControl<string | null>): ValidationErrors | null {
    // Without a choice there is nothing to compare, and this first runs before the input is set.
    const duplicate = value !== null && this.ingredients().some(line => line !== this.original && line.ingredient_id === value);
    return duplicate ? { duplicate: true } : null;
  }

  protected invalid({ invalid, touched }: AbstractControl): boolean {
    return invalid && touched;
  }

  protected saveLine(): void {
    const { ingredientId, quantity, unitId, note, optional } = this.form.getRawValue();
    if (this.form.invalid || !ingredientId || !unitId || quantity === null) {
      this.form.markAllAsTouched();
      return;
    }
    const original = this.original;
    const unit = this.units().find(({ id }) => id === unitId);
    const line: RecipeIngredientLine = {
      ...original,
      ingredient_id: ingredientId,
      name: this.catalog().find(({ id }) => id === ingredientId)?.name,
      quantity: String(quantity),
      unit_id: unitId,
      unit_name: unit?.full_name,
      unit_short_name: unit?.short_name,
      note: note.trim(),
      optional,
    };
    this.ingredients.update(lines => (original ? lines.map(other => (other === original ? line : other)) : [...lines, line]));
    this.selected = [];
    this.formVisible = false;
  }

  protected drop({ previousIndex, currentIndex }: CdkDragDrop<unknown>): void {
    this.move(previousIndex, currentIndex);
  }

  /** Moves a line with the keyboard, and keeps the focus on it. */
  protected moveWithKey(event: Event, from: number, to: number): void {
    event.preventDefault(); // the arrow keys would also scroll the page
    if (to < 0 || to >= this.ingredients().length) {
      return;
    }
    this.move(from, to);
    afterNextRender(() => this.host.nativeElement.querySelectorAll<HTMLElement>('[cdkDragHandle]')[to]?.focus(), { injector: this.injector });
  }

  private move(from: number, to: number): void {
    this.ingredients.update(lines => {
      const moved = [...lines];
      moveItemInArray(moved, from, to);
      return moved;
    });
  }

  protected removeLines(): void {
    this.ingredients.update(lines => lines.filter(line => !this.removing.includes(line)));
    this.selected = [];
    this.removing = [];
  }
}
