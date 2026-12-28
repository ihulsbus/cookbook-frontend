# Design review

What still has to be fixed comes first. Earlier reviews are below it.

## Third review

_Third review, 2026-12-28, of the `feature/theme-setting` branch. Checked twice against Apple's design talks and Human Interface
Guidelines; the names in italics are the pages there. Unless it says "from the code", every point was seen in the running app (Chromium,
desktop and a simulated phone). The second check confirmed all 22 points, corrected some details, and added 6: 2, 7, 14, 15, 24 and 25._

Nothing is left: all 28 points are fixed.

### Fixed

Fixed on 2026-12-28. `e2e/tests/keyboard.spec.ts` checks 1 to 7, `e2e/tests/forms.spec.ts` 8 to 15, and `e2e/tests/phone.spec.ts`
16, 17, 18, 20, 21 and 27.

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

- [x] **8. Closing New recipe threw away what was typed.** The text stays until the recipe is created or the app is reloaded, also after
  Cancel.
- [x] **9. Messages covered the buttons, and errors were gone too soon.** All messages are now at the bottom of the page, above the tab bar
  on a phone. On a computer they covered Save as well. Errors stay until they are closed or the user tries again.
  `app-message.service.ts`.
- [x] **10. There was no way to try again when loading failed.** Every page and list now has Try again, and the edit page a way back to the
  recipe. `load-error.component.ts`, `catalog.ts`.
- [x] **11. Searching recipes made the page flicker.** The old recipes stay, dimmed, until the answer arrives.
- [x] **12. Creating an ingredient showed no progress, and a second click sent it again.** The button shows it, and it is sent only once.
- [x] **13. Enter did not save** in New ingredient, Edit ingredient, Add ingredient and Edit unit. It does now, and in New recipe too.
- [x] **14. After a failed save, the keyboard stayed on Save.** The focus goes to the first wrong field, in dialogs as well, and errors are
  linked to their fields. `field-error.directive.ts`, `first-error.service.ts`.
- [x] **15. Screen readers got too little guidance.** The profile and start page have headings, and the number of recipes or ingredients
  found is announced. Still not tried with a real screen reader.
- [x] **16. Search was hidden on phones.** The field is always there, next to Filters. That button shows how many filters are on.
- [x] **17. Some motion ignored the "reduce motion" setting.** The grey blocks, the ripple in buttons and dragged rows now keep still as well.
- [x] **18. A dialog blocked the page while it faded out.** Clicks now reach the page at once.
- [x] **19. A dragged ingredient jumped into place.** It now moves there in 0.2 seconds.
- [x] **20. The filter drawer could not be swiped away.** It follows the finger, and closes after half its width or a quick swipe.
  `swipe-to-close.directive.ts`.
- [x] **21. On a phone on its side, the bars took a third of the height.** While editing a recipe there, only a lower bar with Cancel and
  Save is left: 51 of 390 px instead of 126.
- [x] **22. The font is only on Apple devices.** Avenir stays there. Other devices use their own system font, which is what Apple advises,
  instead of Arial. Large titles have tighter letters.
- [x] **23. Some words were vague or changed along the way.** Messages say what happened, a recipe has a "Name" everywhere, changes are
  saved with "Save", and the profile page shows a role instead of technical groups.
- [x] **24. Deleting a recipe asked first, although it can be undone.** It now goes to the trash at once, with Undo in the message. The
  question is only asked when there are unsaved changes, because the trash does not keep those.
- [x] **25. Empty pages did not say what to do next.** They offer New recipe, or Clear filters when a search finds nothing.
- [x] **26. Some controls were slightly small on phones.** Fields, select buttons and page numbers are now 44 px high.
- [x] **27. Cancel and Save were at the bottom of dialogs on phones.** Forms have them at the top left and right. Questions keep them at the
  bottom, like alerts on iPhone. So do forms with very large text, for lack of room.
- [x] **28. Icons in the tab bar were outlined.** They are now filled. PrimeIcons has none, so they are drawn in `pages.ts`.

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

The three points that were still open became 16, 27 and 28 of the third review.

Kept on purpose:

- **The Appearance setting.** Apple advises against a setting per app, because people expect the one of their system to work. It
  was asked for, and follows the system unless someone changes it.
- **No Liquid Glass.** It is meant for Apple's own platforms. Apple made it easier to read in 2026, with darker edges and
  a setting for less transparency, which is also a reason to not imitate the first version.

## Not reviewed

- Safari and Firefox. The third review used Chromium only.
- Recipe photos of our own: the changes were checked with the photos of the start page.
- VoiceOver, and a real iPhone.
