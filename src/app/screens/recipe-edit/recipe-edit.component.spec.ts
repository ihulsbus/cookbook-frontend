import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { FileSelectEvent } from 'primeng/fileupload';
import { of, throwError } from 'rxjs';
import { BffService, CategoryService, CuisinetypeService, DifficultylevelService, FullRecipe, ImageService, TagService } from '../../lib/api-client';
import { RecipeEditComponent } from './recipe-edit.component';

const recipe = {
  id: 'r1',
  name: 'Soup',
  description: 'Warm',
  serving_count: 4,
  ingredients: [{ ingredient_id: 'i1', quantity: '1', unit_id: 'u1' }],
  instructions: [{ sequence: 1, description: 'Cook' }],
  metadata: null,
  images: [],
  warnings: [],
} as unknown as FullRecipe;

describe('RecipeEditComponent', () => {
  const bff = { getFullRecipe: vi.fn(), updateFullRecipe: vi.fn() };
  const images = { createImage: vi.fn(), updateImage: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };

  beforeEach(() => vi.resetAllMocks());

  function edit(loaded: FullRecipe = recipe) {
    bff.getFullRecipe.mockReturnValue(of(structuredClone(loaded)));
    images.createImage.mockReturnValue(of({}));
    images.updateImage.mockReturnValue(of({}));
    const empty = () => of({ data: [] });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: BffService, useValue: bff },
        { provide: ImageService, useValue: images },
        { provide: MessageService, useValue: messages },
        { provide: CategoryService, useValue: { getAllCategory: empty } },
        { provide: CuisinetypeService, useValue: { getAllCuisinetype: empty } },
        { provide: DifficultylevelService, useValue: { getAllDificultylevels: empty } },
        { provide: TagService, useValue: { getAllTags: empty } },
      ],
    });
    // The logic only: the template is checked by the compiler and in the browser.
    TestBed.overrideComponent(RecipeEditComponent, { set: { template: '', imports: [] } });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RecipeEditComponent);
    fixture.componentRef.setInput('id', 'r1');
    fixture.detectChanges();
    return { component: fixture.componentInstance, fixture, navigate };
  }

  it('saves the recipe and shows it', () => {
    const { component, navigate } = edit();
    bff.updateFullRecipe.mockReturnValue(of({ parts: [{ part: 'recipe', status: 'saved' }] }));

    component['confirmSave'](component['form']()!);

    expect(bff.updateFullRecipe).toHaveBeenCalledWith('r1', expect.objectContaining({ name: 'Soup' }));
    expect(navigate).toHaveBeenCalledWith(['/app/recipes', 'r1']);
  });

  it.each([
    ['a part failed', () => of({ parts: [{ part: 'metadata', status: 'failed', error: 'down' }] }), 'metadata (down)'],
    ['the request failed', () => throwError(() => new HttpErrorResponse({ status: 502 })), 'could not be saved'],
  ])('stays on the page when %s', (_, response, detail) => {
    const { component, navigate } = edit();
    bff.updateFullRecipe.mockImplementation(response);

    component['confirmSave'](component['form']()!);

    expect(navigate).not.toHaveBeenCalled();
    expect(component['saving']()).toBe(false);
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: expect.stringContaining(detail) }));
  });

  it('asks before saving a recipe without ingredients', () => {
    const { component } = edit({ ...recipe, ingredients: [] });

    component['confirmSave'](component['form']()!);

    expect(component['noIngredientsDialog']).toBe(true);
    expect(bff.updateFullRecipe).not.toHaveBeenCalled();
  });

  it('does not save a recipe without steps, and marks what is wrong', () => {
    const { component } = edit({ ...recipe, instructions: [] });
    const form = component['form']()!;
    expect(component['invalid'](form.controls.steps)).toBe(false);

    component['confirmSave'](form);

    expect(component['invalid'](form.controls.steps)).toBe(true);
    expect(bff.updateFullRecipe).not.toHaveBeenCalled();
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
  });

  describe('deleting steps', () => {
    const three = { ...recipe, instructions: ['Chop', 'Fry', 'Serve'].map((description, index) => ({ sequence: index + 1, description })) } as FullRecipe;
    const steps = (component: RecipeEditComponent) => component['form']()!.controls.steps.controls.map(step => step.value.description);
    const undo = () => messages.add.mock.lastCall![0].data.run();

    it('puts them back one by one, where they were', () => {
      const { component } = edit(three);
      component['removeStep'](component['form']()!, 0);
      component['removeStep'](component['form']()!, 1);
      expect(steps(component)).toEqual(['Fry']);
      expect(messages.add).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'Step 2 deleted' }));

      undo();
      expect(steps(component)).toEqual(['Fry', 'Serve']);
      undo();
      expect(steps(component)).toEqual(['Chop', 'Fry', 'Serve']);
      expect(messages.add).toHaveBeenCalledTimes(3);
      expect(component.canLeave()).toBe(true);
    });

    it('does not offer to undo an empty step', () => {
      const { component } = edit();
      component['addStep'](component['form']()!);
      component['removeStep'](component['form']()!, 1);
      expect(messages.add).not.toHaveBeenCalled();
    });

    it('takes the offer away with the page, but not after saving', () => {
      const left = edit(three);
      left.component['removeStep'](left.component['form']()!, 0);
      messages.clear.mockClear();
      left.fixture.destroy();
      expect(messages.clear).toHaveBeenCalled();

      TestBed.resetTestingModule();
      const saved = edit(three);
      bff.updateFullRecipe.mockReturnValue(of({ parts: [] }));
      saved.component['removeStep'](saved.component['form']()!, 0);
      saved.component['confirmSave'](saved.component['form']()!);
      messages.clear.mockClear();
      saved.fixture.destroy();
      expect(messages.clear).not.toHaveBeenCalled();
    });
  });

  it('shows which parts could not be loaded', () => {
    const { component } = edit({ ...recipe, warnings: [{ part: 'images', message: 'images could not be loaded' }, { part: 'metadata', message: 'x' }] });
    expect(component['otherWarnings']()).toEqual([{ part: 'images', message: 'images could not be loaded' }]);
  });

  it('adds the first cover image and replaces an existing one', () => {
    const { component } = edit();
    const file = new File(['x'], 'cover.png');
    bff.getFullRecipe.mockReturnValue(of({ ...recipe, images: [{ id: 'img1', url: 'signed' }] }));

    component['uploadCover']({ currentFiles: [file] } as unknown as FileSelectEvent);
    expect(images.createImage).toHaveBeenCalledWith('recipe', 'r1', file);
    expect(component['cover']()?.url).toBe('signed');

    component['uploadCover']({ currentFiles: [file] } as unknown as FileSelectEvent);
    expect(images.updateImage).toHaveBeenCalledWith('img1', file);
  });

  it('does not upload a file the upload component refused', () => {
    const { component } = edit();

    component['uploadCover']({ files: [new File(['x'], 'big.png')], currentFiles: [] } as unknown as FileSelectEvent);

    expect(images.createImage).not.toHaveBeenCalled();
  });

  describe('with unsaved changes', () => {
    function change() {
      const { component } = edit();
      component['form']()!.controls.steps.at(0).controls.description.setValue('Bake');
      return component;
    }

    it('asks before leaving, and stays or leaves as answered', async () => {
      const component = change();

      const stay = component.canLeave();
      expect(component['leaveRequest']()).not.toBeNull();
      component['answerLeave'](false);
      await expect(stay).resolves.toBe(false);

      const leave = component.canLeave();
      component['answerLeave'](true);
      await expect(leave).resolves.toBe(true);
    });

    it('lets the browser warn when the tab closes', () => {
      const event = new Event('beforeunload', { cancelable: true });
      change()['warnBeforeUnload'](event as BeforeUnloadEvent);
      expect(event.defaultPrevented).toBe(true);
    });

    it('does not ask after saving', () => {
      const component = change();
      bff.updateFullRecipe.mockReturnValue(of({ parts: [{ part: 'recipe', status: 'saved' }] }));
      component['confirmSave'](component['form']()!);
      expect(component.canLeave()).toBe(true);
    });

    it('does not ask after the recipe is deleted', () => {
      const component = change();
      component['forgetChanges']();
      expect(component.canLeave()).toBe(true);
    });

    it('still asks when a part was not saved', () => {
      const component = change();
      bff.updateFullRecipe.mockReturnValue(of({ parts: [{ part: 'recipe', status: 'failed' }] }));
      component['confirmSave'](component['form']()!);
      expect(component.canLeave()).not.toBe(true);
    });
  });

  it('does not ask when nothing changed', () => {
    expect(edit().component.canLeave()).toBe(true);
  });
});
