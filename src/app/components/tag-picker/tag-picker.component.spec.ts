import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Subject, throwError } from 'rxjs';
import { Tag, TagService } from '../../lib/api-client';
import { TagPickerComponent } from './tag-picker.component';

describe('TagPickerComponent', () => {
  const service = { createTag: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };
  const vegan: Tag = { id: 't1', name: 'Vegan' };
  const quick: Tag = { id: 't2', name: 'Quick' };
  const creating = (newName: string) => ({ id: null, name: `Create "${newName}"`, newName });

  beforeEach(() => vi.resetAllMocks());

  function create(value: Tag[] = [], tags = [{ ...vegan, recipe_count: 3 }, quick]) {
    TestBed.configureTestingModule({
      providers: [{ provide: TagService, useValue: service }, { provide: MessageService, useValue: messages }],
    });
    const control = new FormControl(value, { nonNullable: true });
    const fixture = TestBed.createComponent(TagPickerComponent);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('tags', tags);
    fixture.componentRef.setInput('inputId', 'picker');
    fixture.componentRef.setInput('labelId', 'label');
    fixture.detectChanges();
    const found = vi.fn();
    fixture.componentInstance.found.subscribe(found);
    return { control, found, picker: fixture.componentInstance };
  }

  /** What the field does before it reports a choice. */
  function choose({ control, picker }: ReturnType<typeof create>, option: ReturnType<typeof creating>) {
    control.setValue([...control.value, option as unknown as Tag]);
    picker['select'](option);
  }

  it('offers to create a name only when no tag has it', () => {
    const { picker } = create();

    picker['search'](' ve ');
    expect(picker['options']()).toEqual([vegan, creating('ve')]);
    picker['search'](' VEGÁN');
    expect(picker['options']()).toEqual([vegan]);
    picker['search']('');
    expect(picker['options']()).toEqual([vegan, quick]);
  });

  it('does not create the name of a moment ago', () => {
    const { picker } = create();
    picker['search']('ve');
    picker['typing']();
    expect(picker['options']()).toEqual([vegan]);
  });

  it('creates and adds a tag, and says when it is busy', () => {
    const response = new Subject<Tag>();
    service.createTag.mockReturnValue(response);
    const created = create([quick]);
    choose(created, creating('Party food'));

    expect(service.createTag).toHaveBeenCalledWith({ name: 'Party food' });
    expect(created.control.value).toEqual([quick]);
    expect(created.picker.creating()).toBe(true);

    response.next({ id: 't3', name: 'Party food' });
    expect(created.control.value).toEqual([quick, { id: 't3', name: 'Party food' }]);
    expect(created.found).toHaveBeenCalledWith({ id: 't3', name: 'Party food' });
    expect(created.picker.creating()).toBe(false);
  });

  it.each([[[]], [[vegan]]])('selects the existing tag once when the name is taken (already chosen: %j)', chosen => {
    service.createTag.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'tag already exists', tag: vegan } })));
    const created = create(chosen, []);
    choose(created, creating('vegan'));

    expect(created.control.value).toEqual([vegan]);
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('shows any other error', () => {
    service.createTag.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const created = create();
    choose(created, creating('Party'));

    expect(created.control.value).toEqual([]);
    expect(created.picker.creating()).toBe(false);
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
  });
});
