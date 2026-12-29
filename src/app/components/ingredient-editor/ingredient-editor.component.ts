import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, linkedSignal, model, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { LoadErrorComponent } from '../load-error/load-error.component';
import { RecipeIngredientLine, Unit, UnitService } from '../../lib/api-client';
import { Catalog } from '../../lib/catalog';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { FirstErrorService } from '../../lib/first-error.service';
import { notBlank } from '../../lib/form-validators';
import { amountText, groupBySection, sectionOf } from '../../lib/ingredient-sections';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { IngredientPickerComponent, PickedIngredient } from '../ingredient-picker/ingredient-picker.component';

/** The database keeps 4 decimals and 8 digits before them. */
const DECIMALS = 4;
const MIN_QUANTITY = 0.0001;
const MAX_QUANTITY = 99_999_999;
const MAX_SECTION_LENGTH = 100; // the limit of the BFF

/** The heading of a section, as a row between the ingredients. */
interface Heading {
  heading: string;
}
type Row = Heading | RecipeIngredientLine;

@Component({
  selector: 'app-ingredient-editor',
  templateUrl: './ingredient-editor.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, CheckboxModule, DialogModule, DragDropModule, FieldErrorDirective, IngredientPickerComponent, InputNumberModule, InputTextModule, LoadErrorComponent, ReactiveFormsModule, ReturnFocusDirective, SelectModule, TableModule],
})
export class IngredientEditorComponent {
  private readonly unitService = inject(UnitService);
  private readonly messages = inject(MessageService);
  private readonly firstError = inject(FirstErrorService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly ingredients = model.required<RecipeIngredientLine[]>();

  /** The section names in order, starting with '' for no section. Keeps new sections, which have no ingredients yet. */
  protected readonly sections = linkedSignal<RecipeIngredientLine[], string[]>({
    source: this.ingredients,
    computation: (lines, previous) => groupBySection(lines, previous?.value).map(({ name }) => name),
  });
  protected readonly sectionOptions = computed(() => this.sections().map(name => ({ value: name, label: name || 'No section' })));
  protected readonly rows = computed(() =>
    groupBySection(this.ingredients(), this.sections()).flatMap<Row>(({ name, lines }) => (name ? [{ heading: name }, ...lines] : lines)),
  );

  protected readonly unitCatalog = new Catalog<Unit>('units', (page, limit) => this.unitService.getAllUnits(page, limit), inject(DestroyRef));
  protected readonly units = this.unitCatalog.items;
  protected readonly unitsError = computed(() => Catalog.error([this.unitCatalog]));

  /** The line being edited, or null for a new one. */
  protected original: RecipeIngredientLine | null = null;
  protected readonly form = new FormGroup({
    ingredient: new FormControl<PickedIngredient | null>(null, Validators.required),
    quantity: new FormControl<number | null>(null, Validators.min(MIN_QUANTITY)),
    unitId: new FormControl<string | null>(null),
    section: new FormControl('', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true }),
    optional: new FormControl(false, { nonNullable: true }),
  }, [control => this.notInSection(control), amountWithUnit]);

  /** The section being renamed, or null for a new one. */
  protected originalSection: string | null = null;
  protected readonly sectionName = new FormControl('', { nonNullable: true, validators: [notBlank, control => this.newSectionName(control)] });
  protected readonly maxSectionLength = MAX_SECTION_LENGTH;
  protected sectionVisible = false;

  protected readonly decimals = DECIMALS;
  protected readonly maxQuantity = MAX_QUANTITY;
  protected formVisible = false;
  protected selected: RecipeIngredientLine[] = [];
  /** Lines waiting for the user to confirm their removal. */
  protected removing: RecipeIngredientLine[] = [];

  protected loadUnits(): void {
    Catalog.retry([this.unitCatalog]);
  }

  protected openForm(line: RecipeIngredientLine | null): void {
    this.original = line;
    this.form.reset({
      ingredient: line ? { id: line.ingredient_id, name: line.name || 'Unknown ingredient' } : null,
      quantity: Number(line?.quantity) || null,
      unitId: line?.unit_id ?? null,
      section: line ? sectionOf(line) : this.sections().at(-1),
      note: line?.note ?? '',
      optional: line?.optional ?? false,
    });
    this.formVisible = true;
  }

  /** A section can hold an ingredient only once. */
  private notInSection(group: AbstractControl): ValidationErrors | null {
    const { ingredient, section } = group.value as { ingredient: PickedIngredient | null; section: string };
    // Without a choice there is nothing to compare, and this first runs before the input is set.
    return ingredient && this.isUsed(ingredient.id, section, this.original) ? { duplicate: true } : null;
  }

  private isUsed(ingredientId: string, section: string, except: RecipeIngredientLine | null): boolean {
    return this.ingredients().some(line => line !== except && line.ingredient_id === ingredientId && sectionOf(line) === section);
  }

  private newSectionName({ value }: AbstractControl<string>): ValidationErrors | null {
    const name = value.trim().toLowerCase();
    // This first runs with an empty name, before the input is set.
    const exists = name && this.sections().some(section => section !== this.originalSection && section.toLowerCase() === name);
    return exists ? { duplicate: true } : null;
  }

  protected invalid({ invalid, touched }: AbstractControl): boolean {
    return invalid && touched;
  }

  protected saveLine(): void {
    const { ingredient, quantity, unitId, section, note, optional } = this.form.getRawValue();
    if (this.form.invalid || !ingredient) {
      this.form.markAllAsTouched();
      this.firstError.focus();
      return;
    }
    const original = this.original;
    const unit = this.units().find(({ id }) => id === unitId);
    const line: RecipeIngredientLine = {
      ...original,
      ingredient_id: ingredient.id,
      name: ingredient.name,
      section: section || undefined,
      quantity: String(quantity ?? 0),
      unit_id: unitId ?? undefined,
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

  protected isHeading(row: Row): row is Heading {
    return 'heading' in row;
  }

  protected readonly isSelectable = ({ data }: { data: Row }) => !this.isHeading(data);

  /** Keeps the row of a section, and with it the focus, when other rows change. */
  protected readonly trackRow = (_: number, row: Row) => (this.isHeading(row) ? row.heading : row);

  protected moveLabel(line: RecipeIngredientLine): string {
    const section = sectionOf(line);
    const lines = this.ingredients().filter(other => sectionOf(other) === section);
    return `Move ${line.name}, ${lines.indexOf(line) + 1} of ${lines.length}${section && ` in ${section}`}. Use the up and down arrow keys.`;
  }

  protected amount(line: RecipeIngredientLine): string {
    return amountText(line, line.unit_short_name);
  }

  protected hasLines(section: string): boolean {
    return this.ingredients().some(line => sectionOf(line) === section);
  }

  /** Moves a line with the keyboard, and keeps the focus on it. */
  protected moveWithKey(event: Event, from: number, to: number): void {
    event.preventDefault(); // the arrow keys would also scroll the page
    if (to < 0 || to >= this.rows().length) {
      return;
    }
    const handle = this.move(from, to);
    this.focusLater(() => this.host.nativeElement.querySelectorAll<HTMLElement>('[cdkDragHandle]')[handle]);
  }

  private focusLater(element: () => HTMLElement | null): void {
    afterNextRender(() => element()?.focus(), { injector: this.injector });
  }

  /** Moves a line to another row, and into the section whose heading is above it. Returns its new place among the lines. */
  private move(from: number, to: number): number {
    const rows = [...this.rows()];
    const line = rows[from] as RecipeIngredientLine;
    moveItemInArray(rows, from, to);
    const headings = rows.slice(0, to).filter(row => this.isHeading(row));
    const section = headings.at(-1)?.heading ?? '';
    const lines = rows.filter((row): row is RecipeIngredientLine => !this.isHeading(row));
    if (section !== sectionOf(line)) {
      if (this.isUsed(line.ingredient_id, section, line)) {
        this.refuse(`${line.name} is already ${section ? `in "${section}"` : 'in the list without a section'}.`);
        return this.ingredients().indexOf(line);
      }
      lines[lines.indexOf(line)] = { ...line, section: section || undefined };
      this.selected = [];
    }
    this.ingredients.set(lines);
    return to - headings.length;
  }

  private refuse(detail: string): void {
    this.messages.add({ severity: 'warn', summary: 'Not moved', detail });
  }

  protected openSection(name: string | null): void {
    this.originalSection = name;
    this.sectionName.reset(name ?? '');
    this.sectionVisible = true;
  }

  protected saveSection(): void {
    if (this.sectionName.invalid) {
      this.sectionName.markAsTouched();
      this.firstError.focus();
      return;
    }
    const original = this.originalSection;
    const name = this.sectionName.value.trim();
    if (original === null) {
      this.sections.update(sections => [...sections, name]);
    } else {
      this.renameSection(original, name, this.sections().map(section => (section === original ? name : section)));
    }
    this.sectionVisible = false;
  }

  /** Removes only the heading: the ingredients join the section above it. */
  protected removeSection(name: string): void {
    const above = this.sections()[this.sections().indexOf(name) - 1];
    const twice = this.ingredients().find(line => sectionOf(line) === name && this.isUsed(line.ingredient_id, above, line));
    if (twice) {
      this.refuse(`${twice.name} is also in the section above "${name}". Remove one of them first.`);
      return;
    }
    this.renameSection(name, above, this.sections().filter(section => section !== name));
  }

  private renameSection(from: string, to: string, sections: string[]): void {
    // The old lines first, to not mix up their order with those of the section they join.
    const lines = groupBySection(this.ingredients(), this.sections()).flatMap(section => section.lines);
    this.ingredients.set(lines.map(line => (sectionOf(line) === from ? { ...line, section: to || undefined } : line)));
    this.sections.set(sections);
    this.selected = [];
  }

  /** Swaps a section with the one above it, and keeps the focus on it. */
  protected moveSectionUp(name: string): void {
    const sections = [...this.sections()];
    const index = sections.indexOf(name);
    moveItemInArray(sections, index, index - 1);
    this.ingredients.set(groupBySection(this.ingredients(), sections).flatMap(({ lines }) => lines));
    this.sections.set(sections);
    // The first section cannot move up any further, so its button is disabled.
    const button = index === 2 ? '[data-rename] button' : '[data-move-up] button';
    this.focusLater(() => this.host.nativeElement.querySelectorAll<HTMLElement>(button)[index - 2]);
  }

  protected removeLines(): void {
    this.ingredients.update(lines => lines.filter(line => !this.removing.includes(line)));
    this.selected = [];
    this.removing = [];
  }
}

/** An amount and a unit only make sense together. Both can be left out. */
function amountWithUnit(group: AbstractControl): ValidationErrors | null {
  const { quantity, unitId } = group.value as { quantity: number | null; unitId: string | null };
  if (quantity === null && unitId) {
    return { amountMissing: true };
  }
  return quantity !== null && !unitId ? { unitMissing: true } : null;
}
