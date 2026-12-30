import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { Tag, TagService } from '../../lib/api-client';
import { TagsComponent } from './tags.component';

describe('TagsComponent', () => {
  const vegan: Tag = { id: 't1', name: 'Vegan', recipe_count: 2 };
  const creme: Tag = { id: 't2', name: 'Crème', recipe_count: 1 };
  const unused: Tag = { id: 't3', name: 'Unused', recipe_count: 0 };
  const service = { getAllTags: vi.fn(), updateTag: vi.fn(), deleteTag: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    service.getAllTags.mockReturnValue(of({ data: [vegan, creme, unused] }));
  });

  function create() {
    TestBed.configureTestingModule({
      providers: [{ provide: TagService, useValue: service }, { provide: MessageService, useValue: messages }],
    });
    const fixture = TestBed.createComponent(TagsComponent);
    fixture.detectChanges();
    return { tags: fixture.componentInstance, element: fixture.nativeElement as HTMLElement };
  }

  it('shows how many recipes have a tag', () => {
    const rows = [...create().element.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].slice(0, 2).map(cell => cell.textContent.trim()));
    expect(rows).toEqual([['Crème', '1'], ['Unused', '0'], ['Vegan', '2']]);
  });

  it('searches without accents and case', () => {
    const { tags } = create();
    tags['search'](' CREME');
    expect(tags['shown']()).toEqual([creme]);
    expect(tags['found']()).toBe('1 tag found');
  });

  it('renames a tag', () => {
    service.updateTag.mockReturnValue(of(vegan));
    const { tags } = create();
    tags['rename'](vegan);
    tags['name'].setValue(' Plant-based ');
    tags['save'](vegan);

    expect(service.updateTag).toHaveBeenCalledWith('t1', { id: 't1', name: 'Plant-based' });
    expect(tags['renaming']()).toBeNull();
    expect(service.getAllTags).toHaveBeenCalledTimes(2);
  });

  it.each([' ', 'a'.repeat(101)])('refuses the name "%s"', name => {
    const { tags } = create();
    tags['rename'](vegan);
    tags['name'].setValue(name);
    tags['save'](vegan);
    expect(service.updateTag).not.toHaveBeenCalled();
    expect(tags['invalid'](tags['name'])).toBe(true);
  });

  it('names the tag that already has the name, and stays open', () => {
    service.updateTag.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'tag already exists', tag: creme } })));
    const { tags } = create();
    tags['rename'](vegan);
    tags['name'].setValue('creme');
    tags['save'](vegan);

    expect(tags['renaming']()).toBe(vegan);
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ detail: 'The tag "Crème" already exists.' }));
  });

  it.each([
    [vegan, '2 recipes lose this tag.'],
    [creme, '1 recipe loses this tag.'],
    [unused, 'No recipe has this tag.'],
  ])('says what deleting costs', (tag, text) => {
    const { tags } = create();
    tags['deleting'].set(tag);
    expect(tags['loss']()).toBe(text);
  });

  it('deletes a tag', () => {
    service.deleteTag.mockReturnValue(of(null));
    const { tags } = create();
    tags['deleting'].set(vegan);
    tags['delete'](vegan);
    expect(service.deleteTag).toHaveBeenCalledWith('t1');
    expect(tags['deleting']()).toBeNull();
    expect(service.getAllTags).toHaveBeenCalledTimes(2);
  });

  it('says when the tags could not be loaded', () => {
    service.getAllTags.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(create().element.textContent).toContain('The tags could not be loaded.');
  });
});
