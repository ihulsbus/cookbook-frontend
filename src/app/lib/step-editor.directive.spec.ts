import { Component, CUSTOM_ELEMENTS_SCHEMA, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StepEditorDirective } from './step-editor.directive';

// Stands in for PrimeNG's editor, which needs a real browser.
@Component({
  template: '<p-editor [appStepEditor]="name()" />',
  imports: [StepEditorDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
class PageComponent {
  readonly name = signal('Step 2');
}

describe('StepEditorDirective', () => {
  it('names the text, also after its number changes, and leaves Tab to the browser', () => {
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    const editor = { root: document.createElement('div'), keyboard: { bindings: { Tab: [{}], Enter: [{}] } } };

    fixture.debugElement.children[0].triggerEventHandler('onInit', { editor });
    fixture.detectChanges();
    expect(editor.root.getAttribute('role')).toBe('textbox');
    expect(editor.root.getAttribute('aria-label')).toBe('Step 2');
    expect(editor.keyboard.bindings).toEqual({ Enter: [{}] });

    fixture.componentInstance.name.set('Step 1');
    fixture.detectChanges();
    expect(editor.root.getAttribute('aria-label')).toBe('Step 1');
  });
});
