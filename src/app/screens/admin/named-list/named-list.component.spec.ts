import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { CategoryService, CuisinetypeService, Tag, TagService } from '../../../lib/api-client';
import { NamedKind } from '../../../lib/named-entries';
import { NamedListComponent } from './named-list.component';

describe('NamedListComponent', () => {
  const vegan: Tag = { id: 't1', name: 'Vegan', recipe_count: 2 };
  const creme: Tag = { id: 't2', name: 'Crème', recipe_count: 1 };
  const unused: Tag = { id: 't3', name: 'Unused', recipe_count: 0 };
  const list = vi.fn();
  const [create, update, merge, remove] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
  const messages = { add: vi.fn(), clear: vi.fn() };
  const conflict = (kind: string) => throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'already exists', [kind]: creme } }));

  beforeEach(() => {
    vi.resetAllMocks();
    list.mockReturnValue(of({ data: [vegan, creme, unused] }));
  });

  function open(kind: NamedKind = 'tag') {
    TestBed.configureTestingModule({
      providers: [
        { provide: TagService, useValue: { getAllTags: list, createTag: create, updateTag: update, mergeTag: merge, deleteTag: remove } },
        { provide: CategoryService, useValue: { getAllCategory: list, createCategory: create, updateCategory: update, mergeCategory: merge, deleteCategory: remove } },
        { provide: CuisinetypeService, useValue: { getAllCuisinetype: list, createCuisinetype: create, updateCuisinetype: update, mergeCuisinetype: merge, deleteCuisinetype: remove } },
        { provide: MessageService, useValue: messages },
      ],
    });
    const fixture = TestBed.createComponent(NamedListComponent);
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();
    return { screen: fixture.componentInstance, element: fixture.nativeElement as HTMLElement };
  }

  it('shows how many recipes have an entry', () => {
    const rows = [...open().element.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].slice(0, 2).map(cell => cell.textContent.trim()));
    expect(rows).toEqual([['Crème', '1'], ['Unused', '0'], ['Vegan', '2']]);
  });

  it('searches without accents and case', () => {
    const { screen } = open('category');
    screen['search'](' CREME');
    expect(screen['shown']()).toEqual([creme]);
    expect(screen['found']()).toBe('1 category found');
    screen['search']('x');
    expect(screen['found']()).toBe('No categories found');
  });

  it.each<[NamedKind, string]>([['tag', 'Tags'], ['category', 'Categories'], ['cuisine', 'Cuisines']])('creates, renames, merges and deletes a %s', (kind, title) => {
    [create, update, merge, remove].forEach(call => call.mockReturnValue(of(vegan)));
    const { screen, element } = open(kind);
    expect(element.querySelector('h1')?.textContent).toBe(title);

    screen['create']();
    screen['name'].setValue(' Plant-based ');
    screen['save'](screen['editing']()!);
    expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Plant-based' });

    screen['edit'](vegan);
    screen['name'].setValue(' Plants ');
    screen['save'](vegan);
    expect(update).toHaveBeenCalledExactlyOnceWith('t1', { id: 't1', name: 'Plants' });
    expect(screen['editing']()).toBeNull();

    screen['merge'](vegan);
    screen['confirmMerge']({ from: vegan });
    expect(merge).not.toHaveBeenCalled();
    screen['into'].set('t2');
    screen['confirmMerge']({ from: vegan });
    expect(merge).toHaveBeenCalledExactlyOnceWith('t1', { into: 't2' });
    expect(screen['merging']()).toBeNull();

    screen['askDelete'](unused);
    screen['delete'](unused);
    expect(remove).toHaveBeenCalledExactlyOnceWith('t3');
    expect(screen['deleting']()).toBeNull();
    expect(list).toHaveBeenCalledTimes(5);
  });

  it.each([' ', 'a'.repeat(101)])('refuses the name "%s"', name => {
    const { screen } = open();
    screen['edit'](vegan);
    screen['name'].setValue(name);
    screen['save'](vegan);
    expect(update).not.toHaveBeenCalled();
    expect(screen['invalid'](screen['name'])).toBe(true);
  });

  it('names the entry that already has the name of a new one, and stays open', () => {
    create.mockReturnValue(conflict('category'));
    const { screen } = open('category');
    screen['create']();
    screen['name'].setValue('creme');
    screen['save'](screen['editing']()!);

    expect(screen['editing']()).not.toBeNull();
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ detail: 'The category "Crème" already exists.' }));
  });

  it('offers to merge when the new name is taken', () => {
    update.mockReturnValue(conflict('tag'));
    const { screen } = open();
    screen['edit'](vegan);
    screen['name'].setValue('creme');
    screen['save'](vegan);

    expect(screen['editing']()).toBeNull();
    expect(screen['merging']()).toEqual({ from: vegan, reason: 'Crème already exists. You can merge Vegan into it.' });
    expect(screen['mergeEffect']()).toBe('2 recipes get Crème instead of Vegan. Vegan is then deleted. This cannot be undone.');
  });

  it('merges only into another entry', () => {
    const { screen } = open();
    screen['merge'](creme);
    expect(screen['others']()).toEqual([unused, vegan]);
    expect(screen['mergeEffect']()).toBe('1 recipe gets another tag instead of Crème. Crème is then deleted. This cannot be undone.');
  });

  it('loads again when merging fails, because an entry may be gone', () => {
    merge.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { error: 'tag not found' } })));
    const { screen } = open();
    screen['merge'](vegan, 't2');
    screen['confirmMerge']({ from: vegan });
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ summary: 'Not merged', detail: 'tag not found' }));
    expect(list).toHaveBeenCalledTimes(2);
  });

  it.each([
    [vegan, '2 recipes lose this tag.'],
    [creme, '1 recipe loses this tag.'],
    [unused, 'No recipe has this tag.'],
  ])('says what deleting costs', (tag, text) => {
    const { screen } = open();
    screen['askDelete'](tag);
    expect(screen['deleting']()).toBe(tag);
    expect(screen['loss']()).toBe(text);
  });

  it('asks for a replacement of a cuisine that recipes use', () => {
    const { screen } = open('cuisine');
    screen['askDelete'](vegan);
    expect(screen['deleting']()).toBeNull();
    expect(screen['merging']()?.from).toEqual(vegan);
  });

  it('asks for a replacement when a recipe started to use the cuisine in the meantime', () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'in use', recipe_count: 4 } })));
    const { screen } = open('cuisine');
    screen['askDelete'](unused);
    screen['delete'](unused);
    expect(screen['deleting']()).toBeNull();
    expect(screen['merging']()?.from).toEqual({ ...unused, recipe_count: 4 });
  });

  it('says when the entries could not be loaded', () => {
    list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(open('cuisine').element.textContent).toContain('The cuisines could not be loaded.');
  });
});
