import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { apiErrorMessage } from '../../lib/api-error';
import { Unit, UnitService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { FirstErrorService } from '../../lib/first-error.service';
import { notBlank } from '../../lib/form-validators';
import { fetchAllPages } from '../../lib/pagination';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

/** What a unit can measure, with the unit that the others are converted to. */
const DIMENSIONS = [
  { value: Unit.DimensionEnum.Mass, label: 'Weight', base: 'g' },
  { value: Unit.DimensionEnum.Volume, label: 'Volume', base: 'ml' },
  { value: Unit.DimensionEnum.Count, label: 'Count', base: 'pieces' },
];

/** The database keeps 6 decimals and 10 digits before them. */
const MIN_FACTOR = 0.000001;
const MAX_FACTOR = 9_999_999_999;

/** The units and how they convert. Only admins can change them. */
@Component({
  selector: 'app-units',
  templateUrl: './units.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DialogModule, FieldErrorDirective, InputNumberModule, InputTextModule, LoadErrorComponent, ReactiveFormsModule, ReturnFocusDirective, RouterLink, SelectModule, SkeletonModule, TableModule],
})
export class UnitsComponent {
  private readonly unitService = inject(UnitService);
  private readonly messages = inject(MessageService);
  private readonly firstError = inject(FirstErrorService);
  protected readonly isAdmin = inject(AuthService).isAdmin;

  protected readonly units = signal<Unit[] | undefined>(undefined);
  protected readonly loadError = signal('');
  protected readonly dimensions = DIMENSIONS;
  protected readonly maxFactor = MAX_FACTOR;

  protected editing: Unit | null = null;
  protected readonly saving = signal(false);
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: notBlank }),
    shortName: new FormControl('', { nonNullable: true, validators: notBlank }),
    dimension: new FormControl<Unit.DimensionEnum>(Unit.DimensionEnum.Mass, { nonNullable: true }),
    factor: new FormControl<number | null>(null, [Validators.required, Validators.min(MIN_FACTOR)]),
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set('');
    fetchAllPages<Unit>((page, limit) => this.unitService.getAllUnits(page, limit)).subscribe({
      next: units => this.units.set(units.sort(byDimensionAndSize)),
      error: error => {
        this.units.set([]);
        this.loadError.set(apiErrorMessage(error, 'The units could not be loaded.'));
      },
    });
  }

  protected dimension(value: Unit.DimensionEnum) {
    return DIMENSIONS.find(dimension => dimension.value === value);
  }

  protected edit(unit: Unit): void {
    this.form.reset({ name: unit.full_name, shortName: unit.short_name, dimension: unit.dimension, factor: Number(unit.to_base) });
    this.editing = unit;
  }

  protected invalid({ invalid, touched }: AbstractControl): boolean {
    return invalid && touched;
  }

  protected save({ id }: Unit): void {
    if (this.saving()) {
      return;
    }
    const { name, shortName, dimension, factor } = this.form.getRawValue();
    if (this.form.invalid || factor === null) {
      this.form.markAllAsTouched();
      this.firstError.focus();
      return;
    }
    this.saving.set(true);
    this.messages.clear();
    this.unitService.updateUnit(id, { id, full_name: name.trim(), short_name: shortName.trim(), dimension, to_base: factor.toFixed(6) }).subscribe({
      next: unit => {
        this.saving.set(false);
        this.editing = null;
        this.messages.add({ severity: 'success', summary: 'Unit saved', detail: unit.full_name });
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: 'Not saved', detail: apiErrorMessage(error, 'The unit could not be saved.') });
      },
    });
  }
}

function byDimensionAndSize(a: Unit, b: Unit): number {
  const order = (unit: Unit) => DIMENSIONS.findIndex(({ value }) => value === unit.dimension);
  return order(a) - order(b) || Number(a.to_base) - Number(b.to_base) || a.full_name.localeCompare(b.full_name);
}
