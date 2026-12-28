# Design review

What still has to be fixed comes first, most severe at the top. Earlier reviews are below it.

## To fix

_Third review, 2026-12-28, of the `feature/theme-setting` branch. Checked twice against Apple's design talks and Human Interface
Guidelines; the names in italics are the pages there. Unless it says "from the code", every point was seen in the running app (Chromium,
desktop and a simulated phone). The second check confirmed all 22 points, corrected some details, and added 6: 2, 7, 14, 15, 24 and 25._

### Medium

- [ ] **8. Closing New recipe throws away what was typed**, without a question. This matters most for a description, which can be
  2,000 characters. Fix: keep the text until the next time, or ask as the edit page does. _Modality._
- [ ] **9. Messages cover the buttons on phones, and errors are gone too soon.** On the edit page a message lies over Cancel and Save.
  Errors without a time of their own, such as "Create failed", disappear after 3 seconds. Fix: show messages above the tab bar, and
  keep errors until they are closed. _Feedback._
- [ ] **10. There is no way to try again when loading fails.** Home and the edit page only show an error, and the edit page has no way back
  to the recipe either. A recipe only has Back. From the code, the other pages have the same problem. Fix: add Try again. _Writing:
  say how to fix an error._
- [ ] **11. Searching recipes makes the page flicker.** At every pause in typing, all recipes are replaced by grey blocks until the
  answer arrives. Fix: keep the old results, slightly dimmed, as the ingredients table does. `recipe-browser.component.ts`,
  `startWith({})`. _Loading._
- [ ] **12. Creating an ingredient shows no progress, and a second click sends it again.** The button stays active while waiting. Fix:
  the loading state that other buttons have. `create-ingredient.component.html`. _Feedback._
- [ ] **13. Enter does not save** in New ingredient, Edit ingredient, Add ingredient and Edit unit. It does work for a new section. Fix:
  use a form, as in `recipe-create`. _Keyboards._
- [ ] **14. After a failed save, the keyboard stays on Save.** The page scrolls to the first error, but the focus does not move there. The
  errors of Servings, Cuisine and Difficulty are also not linked to their fields, so a screen reader does not read them there. Fix: focus
  the first wrong field, and add `aria-invalid` and `aria-describedby` as for Name. _Entering data, VoiceOver._
- [ ] **15. Screen readers get too little guidance.** The profile and start page have no headings, and nothing announces new
  search results. Not tried with a real screen reader. _VoiceOver._
- [ ] **16. Search is hidden on phones** behind the Filters button on the recipes page. From the second review, left as it is for now.
  _Searching._

### Low

- [ ] **17. Some motion ignores the "reduce motion" setting:** the pulsing grey blocks while loading, the ripple in buttons and, from the
  code, table rows that make room while dragging. Dialogs, menus and the drawer do follow it. _Motion._
- [ ] **18. A dialog blocks the page while it fades out**, for about 0.3 seconds. A click right after closing is lost. _Motion._
- [ ] **19. A dragged ingredient jumps into place** when it is dropped, instead of moving there. Fix: a transition on
  `.cdk-drag-animating`. _Motion._
- [ ] **20. The filter drawer cannot be swiped away on a phone** (from the code). _Sheets._
- [ ] **21. On a phone on its side, the header and the Save bar take a third of the height** (126 of 390 px). Fix: let the header scroll
  away on the edit page. _Layout._
- [ ] **22. The font is only on Apple devices.** Avenir is not sent along, so Windows and Android show another font, with other
  widths. Fix: use `system-ui` or host a font. Large titles (60 px) could also have slightly tighter letters, about -0.02em. _Typography._
- [ ] **23. Some words are vague or change along the way** (from the code). Messages have titles such as "Error" and "Success". A
  recipe has a "Title" when it is new and a "Name" when editing. An ingredient line is saved with "Update", other things with "Save". The
  profile page shows technical details such as "cookbook-admin". _Writing, Alerts._
- [ ] **24. Deleting a recipe asks first, although it can be undone.** There is an Undo and the trash, so the question is one step too many.
  Apple keeps such questions for what cannot be undone. A matter of taste: asking is also the safe choice. _Alerts._
- [ ] **25. Empty pages do not say what to do next.** Without recipes, the recipes page and, from the code, Home only say "No recipes
  found." Fix: offer New recipe when there are none yet, and Clear filters when a search finds nothing. _Writing._
- [ ] **26. Some controls are slightly small on phones:** page numbers are 40×40 px, fields and select buttons 42 px high. Apple's default
  is 44×44 and its minimum 28×28, so this is only polish. _Accessibility._
- [ ] **27. Cancel and Save are at the bottom of dialogs on phones.** On iPhone, Apple puts Cancel at the top left and Done at the top
  right of a sheet. From the second review. _Sheets._
- [ ] **28. Icons in the tab bar are outlined.** Apple prefers filled ones. PrimeIcons does not have these. From the second review. _Tab
  bars._

### Fixed

The seven most severe points, fixed on 2026-12-28. `e2e/tests/keyboard.spec.ts` checks all of them.

- [x] **1. Escape could take up to 4 seconds to close a dialog.** `CookbookComponent` now listens for the key as well, so Angular updates
  the page at once.
- [x] **2. The step editor trapped the keyboard.** Tab goes to the next field, the editor shows that it has the focus, and it is called
  "Step 1" and so on. Lists in a step can no longer be indented with Tab. `step-editor.directive.ts`.
- [x] **3. The focus was lost when a dialog closed.** It goes back to the button that opened the dialog, or to the start of the page when
  that button is gone. A component with a dialog has to import `ReturnFocusDirective`.
- [x] **4. Deleting a step could not be undone.** A message now offers Undo, one step at a time, until the recipe is saved or left.
- [x] **5. Going back to the recipes lost your place.** The Back button and the browser's back button both return to the same search,
  filters and scroll position. `page-position.service.ts`.
- [x] **6. Text at 200% ran off the screen on phones.** Select buttons and the rows in the Share dialog now wrap. Checked at 320 and
  390 px on the start, recipes, recipe, edit, ingredients and profile pages. A wide ingredients table still scrolls inside its own box.
- [x] **7. Page Down and the space bar did not scroll a page that was just opened.** `main` gets the focus when the page changes.

### What already works well

- Buttons react the moment they are pressed, and dialogs, menus and the drawer open in 0.2 to 0.5 seconds without bouncing.
- A dialog can be closed while it is still opening, without a jump, and menus grow from the button that opened them.
- Deleting a recipe or a step can be undone, and leaving the edit page with unsaved changes asks first.
- At normal text size, all eight pages that were measured fit a screen of 320 px wide.
- On the edit page, every field has a name for screen readers.

## First review, 2026-12-22

_Reviewed against Apple's Human Interface Guidelines, at commit `6eb2231`._

The critical and high findings were fixed in pull request #26, and the ones below on 2026-12-28. Apple's default size for touch targets is 44×44 px, with a minimum of 28×28.

### Medium

- [x] **Screen readers miss some names.** The close button of every dialog has no name. Found by the e2e tests, after the
  review.
- [x] **No dark mode.** The app stays white when the system is dark. `themePreset.ts` already has a dark colour scheme,
  but `app.config.ts` turns it off (`darkModeSelector: 'none'`). The status colours added in #26 cover light mode only,
  and the black logo needs a light version.
- [x] **Small touch targets on phones.** Row buttons in tables are 32×32 px, checkboxes 20×20 and the text editor's
  buttons 28×24.
- [x] **Navigation is hidden on phones** behind a menu button. With three working sections, a tab bar at the bottom fits.
- [x] **Difficulty is a bare number** from 1 to 5, in `recipe-edit`. Use words, such as "Easy".
- [x] **Missing photos dominate the recipe grid.** The dark grey placeholder is the heaviest thing on the page. Use a light
  tint, for example with the recipe's initial.
- [x] **Recipes are hard to follow while cooking.** On a phone the ingredients start 736 px down an 812 px screen, and the
  steps are 16 px text. Make the photo smaller and the steps larger.
- [x] **No style of its own.** Black, white and rounded outlined buttons could belong to any admin tool. Make food
  photography the signature, starting from the slanted photo on the recipe page, and keep the rest quiet.

### Low

- [x] Every page has the browser title "Gourmedy". Use for example "Pancakes – Gourmedy".
- [x] The start page has a Register button that never works. Remove it.
- [x] With text at 200% on a phone, tables scroll sideways inside their box, which hides the row buttons at first.

## Second review, 2026-12-28

Checked again in light and dark mode, after buttons turned out to be hard to see in dark mode. Compared with Apple's current
guidelines (buttons, dark mode, accessibility, toolbars, tab bars, sheets, search fields, segmented controls and layout) and
what Apple said about design at WWDC 2026. Contrast was measured on every screen. Text needs 4.5:1. For outlines and
icons the goal was 3:1, from WCAG.

- [x] **Buttons fall away into the background.** Outlines were 1.7 to 1.9:1 in dark mode and 1.2 to 1.3:1 in light mode, and the
  buttons on the recipe page had none. They are now at least 3:1.
- [x] **Hovering and pressing hardly show.** The color changed by 1.03 to 1.1:1. It is now at least 1.15:1, and pressing is
  stronger. Touch screens no longer keep the hover color after a tap.
- [x] **Fields, checkboxes and switches are faint** as well: 1.5:1 in light mode and 2.3:1 in dark mode.
- [x] **The selected option of a select button is hard to tell apart:** 1.1:1 in light mode and 1.3:1 in dark mode.

The three points that were still open are now 16, 27 and 28 at the top.

Kept on purpose:

- **The Appearance setting.** Apple advises against a setting per app, because people expect the one of their system to work. It
  was asked for, and follows the system unless someone changes it.
- **No Liquid Glass.** It is meant for Apple's own platforms. Apple made it easier to read in 2026, with darker edges and
  a setting for less transparency, which is also a reason to not imitate the first version.

## Not reviewed

- Safari and Firefox. The third review used Chromium only.
- Recipe photos of our own: the changes were checked with the photos of the start page.
- VoiceOver, and a real iPhone.
