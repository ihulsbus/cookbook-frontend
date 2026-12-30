import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, input, signal, untracked, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { EditorInitEvent, EditorModule } from 'primeng/editor';
import { FileSelectEvent, FileUploadModule } from 'primeng/fileupload';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TextareaModule } from 'primeng/textarea';
import { Observable, Subscription, switchMap } from 'rxjs';
import { DescriptionHintComponent } from '../../components/description-hint/description-hint.component';
import { IngredientEditorComponent } from '../../components/ingredient-editor/ingredient-editor.component';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { RecipeDeleteComponent } from '../../components/recipe-delete/recipe-delete.component';
import { RecipePhotoComponent } from '../../components/recipe-photo/recipe-photo.component';
import { SourceEditorComponent } from '../../components/source-editor/source-editor.component';
import { TagPickerComponent } from '../../components/tag-picker/tag-picker.component';
import { apiErrorMessage } from '../../lib/api-error';
import {
  BffService,
  Category,
  CategoryService,
  CuisinetypeService,
  CuisineType,
  DifficultyLevel,
  DifficultylevelService,
  FullRecipe,
  ImageData,
  ImageService,
  SaveResult,
  Tag,
  TagService,
} from '../../lib/api-client';
import { Catalog } from '../../lib/catalog';
import { withName } from '../../lib/difficulty';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { FirstErrorService } from '../../lib/first-error.service';
import { showsError } from '../../lib/form-validators';
import { pageTitle } from '../../lib/page-title';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { StepEditorDirective } from '../../lib/step-editor.directive';
import { ToastAction } from '../../lib/toast-action';
import {MetadataForm, RecipeForm, StepForm, stepForm, toForm, toInput} from './recipe-form';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // the limit of image-service

interface DeletedStep {
  step: StepForm;
  index: number;
}

@Component({
  selector: 'app-recipe-edit',
  templateUrl: './recipe-edit.component.html',
  host: { '(window:beforeunload)': 'warnBeforeUnload($event)' },
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    ButtonModule,
    DescriptionHintComponent,
    DialogModule,
    EditorModule,
    FieldErrorDirective,
    FileUploadModule,
    IngredientEditorComponent,
    InputNumberModule,
    InputTextModule,
    LoadErrorComponent,
    MessageModule,
    MultiSelectModule,
    ReactiveFormsModule,
    RecipeDeleteComponent,
    RecipePhotoComponent,
    ReturnFocusDirective,
    RouterLink,
    SelectModule,
    SkeletonModule,
    SourceEditorComponent,
    StepEditorDirective,
    TagPickerComponent,
    TextareaModule,
  ],
})
export class RecipeEditComponent {
  private readonly bff = inject(BffService);
  private readonly images = inject(ImageService);
  private readonly messages = inject(MessageService);
  private readonly firstError = inject(FirstErrorService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly categoryService = inject(CategoryService);
  private readonly cuisineService = inject(CuisinetypeService);
  private readonly difficultyService = inject(DifficultylevelService);
  private readonly tagService = inject(TagService);

  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly form = signal<RecipeForm | undefined>(undefined);
  /** The recipe as loaded, without the changes in the form. */
  protected readonly recipe = signal<FullRecipe | undefined>(undefined);
  /** Parts that could not be loaded. Missing metadata has a message of its own. */
  protected readonly otherWarnings = computed(() => this.recipe()?.warnings.filter(({ part }) => part !== 'metadata') ?? []);
  protected readonly loadError = signal('');
  protected readonly attempt = signal(0);
  protected readonly saving = signal(false);
  /** A tag that is still being created would be missing from the recipe. */
  protected readonly creatingTag = signal(false);
  protected readonly uploading = signal(false);
  protected readonly invalid = showsError;
  protected readonly cover = signal<ImageData | undefined>(undefined);
  /** Without knowing the images, an upload could add a second cover instead of replacing it. */
  protected readonly coverKnown = signal(false);
  protected readonly maxImageBytes = MAX_IMAGE_BYTES;

  protected noIngredientsDialog = false;
  /** The form's value as last loaded or saved, to tell whether there are unsaved changes. */
  private savedValue = '';
  /** Answers the navigation that waits for the "Discard changes?" dialog. */
  protected readonly leaveRequest = signal<((leave: boolean) => void) | null>(null);
  protected uploadDialog = false;

  private readonly destroyRef = inject(DestroyRef);
  private readonly categoryCatalog = new Catalog<Category>('categories', (page, limit) => this.categoryService.getAllCategory(page, limit), this.destroyRef);
  private readonly tagCatalog = new Catalog<Tag>('tags', (page, limit) => this.tagService.getAllTags(page, limit), this.destroyRef);
  private readonly cuisineCatalog = new Catalog<CuisineType>('cuisines', (page, limit) => this.cuisineService.getAllCuisinetype(page, limit), this.destroyRef);
  private readonly difficultyCatalog = new Catalog<DifficultyLevel>('difficulty levels', (page, limit) => this.difficultyService.getAllDificultylevels(page, limit), this.destroyRef);
  private readonly catalogs = [this.cuisineCatalog, this.difficultyCatalog, this.categoryCatalog, this.tagCatalog];
  protected readonly categories = this.categoryCatalog.items;
  protected readonly tags = this.tagCatalog.items;
  protected readonly cuisines = this.cuisineCatalog.items;
  protected readonly difficulties = computed(() => this.difficultyCatalog.items().map(withName).sort((a, b) => a.level - b.level));
  protected readonly catalogError = computed(() => Catalog.error(this.catalogs));

  /** A step that was just added or put back, to go to once its editor is there. */
  private newStep: StepForm | null = null;
  /** The last one first, to undo them one by one. */
  private deletedSteps: DeletedStep[] = [];

  constructor() {
    effect(onCleanup => {
      const id = this.id();
      this.attempt();
      const loading = untracked(() => this.load(id));
      onCleanup(() => loading.unsubscribe());
    });
    this.destroyRef.onDestroy(() => {
      if (this.deletedSteps.length) {
        this.messages.clear(); // there is nothing left to undo it in
      }
    });
  }

  private load(id: string): Subscription {
    this.form.set(undefined);
    this.loadError.set('');
    return this.bff.getFullRecipe(id).subscribe({
      next: recipe => {
        const form = toForm(recipe);
        this.recipe.set(recipe);
        this.title.setTitle(pageTitle(`Edit ${recipe.name}`));
        this.savedValue = serialize(form);
        this.form.set(form);
        this.cover.set(recipe.images[0]);
        this.coverKnown.set(!recipe.warnings.some(({ part }) => part === 'images'));
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'The recipe could not be loaded.')),
    });
  }

  /** Asks for confirmation if leaving the page would lose changes. */
  canLeave(): boolean | Promise<boolean> {
    if (!this.hasChanges()) {
      return true;
    }
    this.answerLeave(false); // a newer navigation replaces one that still waits
    return new Promise(resolve => this.leaveRequest.set(resolve));
  }

  protected answerLeave(leave: boolean): void {
    this.leaveRequest()?.(leave);
    this.leaveRequest.set(null);
  }

  /** Lets the browser ask when the tab is closed or reloaded, which the router does not see. */
  protected warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasChanges()) {
      event.preventDefault();
    }
  }

  protected readonly unsavedChanges = () => this.hasChanges();

  private hasChanges(): boolean {
    const form = this.form();
    return form !== undefined && serialize(form) !== this.savedValue;
  }

  /** Lets the user leave without a question about unsaved changes. */
  protected forgetChanges(): void {
    const form = this.form();
    this.savedValue = form ? serialize(form) : '';
    this.deletedSteps = [];
  }

  protected incomplete(metadata: MetadataForm): boolean {
    return metadata.touched && metadata.hasError('incomplete');
  }

  protected addStep(form: RecipeForm): void {
    this.newStep = stepForm();
    form.controls.steps.push(this.newStep);
  }

  protected focusIfNew(step: StepForm, { editor }: EditorInitEvent): void {
    if (step !== this.newStep) {
      return;
    }
    this.newStep = null;
    editor.focus();
    editor.container.scrollIntoView({ block: 'center' });
  }

  protected removeStep(form: RecipeForm, index: number): void {
    const step = form.controls.steps.at(index);
    form.controls.steps.removeAt(index);
    this.focusNearStep(index);
    if (step.controls.description.value) {
      this.deletedSteps.unshift({ step, index });
      this.offerUndo(form);
    }
  }

  private offerUndo(form: RecipeForm): void {
    this.messages.clear();
    const last = this.deletedSteps[0];
    if (last) {
      const undo: ToastAction = { label: 'Undo', run: () => this.restoreStep(form) };
      this.messages.add({ severity: 'success', summary: `Step ${last.index + 1} deleted`, data: undo, life: 10_000 });
    }
  }

  private restoreStep(form: RecipeForm): void {
    const last = this.deletedSteps.shift();
    if (last) {
      this.newStep = last.step;
      form.controls.steps.insert(last.index, last.step);
      this.offerUndo(form);
    }
  }

  /** The button that had the focus is gone, so the focus moves to the closest one. */
  private focusNearStep(index: number): void {
    afterNextRender(
      () => {
        const page = this.host.nativeElement;
        const buttons = page.querySelectorAll<HTMLElement>('[data-delete-step] button');
        (buttons[Math.min(index, buttons.length - 1)] ?? page.querySelector<HTMLElement>('[data-add-step] button'))?.focus();
      },
      { injector: this.injector },
    );
  }

  protected confirmSave(form: RecipeForm): void {
    this.messages.clear();
    if (form.invalid) {
      form.markAllAsTouched();
      this.messages.add({ severity: 'warn', summary: 'Not saved yet', detail: 'Check the fields marked in red.' });
      this.firstError.focus('[data-add-step] button'); // without a step, there is no field
    } else if (!form.controls.ingredients.value.length) {
      this.noIngredientsDialog = true;
    } else {
      this.save(form);
    }
  }

  protected save(form: RecipeForm): void {
    this.noIngredientsDialog = false;
    this.saving.set(true);
    const sentValue = serialize(form);
    this.bff.updateFullRecipe(this.id(), toInput(form)).subscribe({
      next: result => {
        this.saving.set(false);
        this.reportSave(result, sentValue);
      },
      error: error => {
        this.saving.set(false);
        this.saveFailed(apiErrorMessage(error, 'The recipe could not be saved.'));
      },
    });
  }

  /** Every part is saved separately, so some can fail. Saving again completes the rest. */
  private reportSave({ parts }: SaveResult, sentValue: string): void {
    const failed = parts.filter(({ status }) => status === 'failed' || status === 'not_attempted');
    if (failed.length) {
      this.saveFailed(`Not saved: ${failed.map(({ part, error }) => (error ? `${part} (${error})` : part)).join(', ')}. Save again to retry.`);
      return;
    }
    this.savedValue = sentValue;
    this.deletedSteps = [];
    this.messages.add({ severity: 'success', summary: 'Recipe saved' });
    this.router.navigate(['/app/recipes', this.id()]);
  }

  private saveFailed(detail: string): void {
    this.messages.add({ severity: 'error', summary: 'Not saved', detail });
  }

  protected uploadCover({ currentFiles }: FileSelectEvent): void {
    const file = currentFiles[0];
    if (!file) {
      return; // refused by the upload component, which says why
    }
    const cover = this.cover();
    const upload: Observable<ImageData> = cover
      ? this.images.updateImage(cover.id, file)
      : this.images.createImage('recipe', this.id(), file);

    this.uploading.set(true);
    this.messages.clear();
    // Read back for the signed URL.
    upload.pipe(switchMap(() => this.bff.getFullRecipe(this.id()))).subscribe({
      next: ({ images }) => {
        this.uploading.set(false);
        this.uploadDialog = false;
        this.cover.set(images[0]);
        this.messages.add({ severity: 'success', summary: 'Cover image uploaded' });
      },
      error: error => {
        this.uploading.set(false);
        this.messages.add({ severity: 'error', summary: 'Not uploaded', detail: apiErrorMessage(error, 'The cover image could not be uploaded.') });
      },
    });
  }

  protected addTag(tag: Tag): void {
    this.tagCatalog.items.update(tags => (tags.some(({ id }) => id === tag.id) ? tags : [...tags, tag]));
  }

  protected loadCatalogs(): void {
    Catalog.retry(this.catalogs);
  }
}

function serialize(form: RecipeForm): string {
  return JSON.stringify(form.getRawValue());
}
