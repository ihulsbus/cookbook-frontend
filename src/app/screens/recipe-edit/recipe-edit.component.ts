import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { EditorModule } from 'primeng/editor';
import { FileSelectEvent, FileUploadModule } from 'primeng/fileupload';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TextareaModule } from 'primeng/textarea';
import { catchError, Observable, of, Subscription, switchMap } from 'rxjs';
import { IngredientEditorComponent } from '../../components/ingredient-editor/ingredient-editor.component';
import { apiErrorMessage } from '../../lib/api-error';
import {
  BffService,
  Category,
  CategoryService,
  CuisinetypeService,
  CuisineType,
  DifficultyLevel,
  DifficultylevelService,
  ImageData,
  ImageService,
  SaveResult,
  Tag,
  TagService,
} from '../../lib/api-client';
import { ImageFallbackDirective } from '../../lib/image-fallback.directive';
import { fetchAllPages } from '../../lib/pagination';
import { draftError, RecipeDraft, toDraft, toInput } from './recipe-input';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // the limit of image-service

@Component({
  selector: 'app-recipe-edit',
  templateUrl: './recipe-edit.component.html',
  imports: [
    ButtonModule,
    DialogModule,
    EditorModule,
    FileUploadModule,
    FormsModule,
    ImageFallbackDirective,
    IngredientEditorComponent,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    MultiSelectModule,
    RouterLink,
    SelectModule,
    SkeletonModule,
    TextareaModule,
  ],
})
export class RecipeEditComponent {
  private readonly bff = inject(BffService);
  private readonly images = inject(ImageService);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly categoryService = inject(CategoryService);
  private readonly cuisineService = inject(CuisinetypeService);
  private readonly difficultyService = inject(DifficultylevelService);
  private readonly tagService = inject(TagService);

  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly draft = signal<RecipeDraft | undefined>(undefined);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly cover = signal<ImageData | undefined>(undefined);
  /** Without knowing the images, an upload could add a second cover instead of replacing it. */
  protected readonly coverKnown = signal(false);
  protected readonly maxImageBytes = MAX_IMAGE_BYTES;

  protected cancelDialog = false;
  protected emptyDialog = false;
  protected uploadDialog = false;

  protected readonly categories = this.catalog<Category>('categories', (page, limit) => this.categoryService.getAllCategory(page, limit));
  protected readonly tags = this.catalog<Tag>('tags', (page, limit) => this.tagService.getAllTags(page, limit));
  protected readonly cuisines = this.catalog<CuisineType>('cuisines', (page, limit) => this.cuisineService.getAllCuisinetype(page, limit));
  protected readonly difficulties = this.catalog<DifficultyLevel>('difficulty levels', (page, limit) => this.difficultyService.getAllDificultylevels(page, limit));

  constructor() {
    effect(onCleanup => {
      const id = this.id();
      const loading = untracked(() => this.load(id));
      onCleanup(() => loading.unsubscribe());
    });
  }

  private load(id: string): Subscription {
    this.draft.set(undefined);
    this.loadError.set('');
    return this.bff.getFullRecipe(id).subscribe({
      next: recipe => {
        this.draft.set(toDraft(recipe));
        this.cover.set(recipe.images[0]);
        this.coverKnown.set(!recipe.warnings.some(({ part }) => part === 'images'));
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'The recipe could not be loaded.')),
    });
  }

  protected addStep(draft: RecipeDraft): void {
    draft.instructions.push({ sequence: draft.instructions.length + 1, description: '' });
  }

  protected removeStep(draft: RecipeDraft, index: number): void {
    draft.instructions.splice(index, 1);
  }

  protected confirmSave(draft: RecipeDraft): void {
    this.messages.clear();
    const error = draftError(draft);
    if (error) {
      this.messages.add({ severity: 'warn', summary: 'Not saved yet', detail: error });
    } else if (!draft.ingredients.length || !draft.instructions.length) {
      this.emptyDialog = true;
    } else {
      this.save(draft);
    }
  }

  protected save(draft: RecipeDraft): void {
    this.emptyDialog = false;
    this.saving.set(true);
    this.bff.updateFullRecipe(this.id(), toInput(draft)).subscribe({
      next: result => {
        this.saving.set(false);
        this.reportSave(result);
      },
      error: error => {
        this.saving.set(false);
        this.saveFailed(apiErrorMessage(error, 'The recipe could not be saved.'));
      },
    });
  }

  /** Every part is saved separately, so some can fail. Saving again completes the rest. */
  private reportSave({ parts }: SaveResult): void {
    const failed = parts.filter(({ status }) => status === 'failed' || status === 'not_attempted');
    if (failed.length) {
      this.saveFailed(`Not saved: ${failed.map(({ part, error }) => (error ? `${part} (${error})` : part)).join(', ')}. Save again to retry.`);
      return;
    }
    this.messages.add({ severity: 'success', summary: 'Recipe saved' });
    this.router.navigate(['/app/recipes', this.id()]);
  }

  private saveFailed(detail: string): void {
    this.messages.add({ severity: 'error', summary: 'Save failed', detail, life: 8000 });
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
        this.messages.add({ severity: 'error', summary: 'Upload failed', detail: apiErrorMessage(error, 'The cover image could not be uploaded.') });
      },
    });
  }

  private catalog<T>(name: string, fetchPage: Parameters<typeof fetchAllPages<T>>[0]) {
    return toSignal(
      fetchAllPages<T>(fetchPage).pipe(
        catchError(() => {
          this.messages.add({ severity: 'error', summary: 'Error', detail: `The ${name} could not be loaded` });
          return of<T[]>([]);
        }),
      ),
      { initialValue: [] as T[] },
    );
  }
}
