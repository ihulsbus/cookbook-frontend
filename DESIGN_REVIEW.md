# Design review

_Reviewed on 2026-12-22 against Apple's Human Interface Guidelines, at commit `6eb2231`._

The critical and high findings were fixed in pull request #26, and the ones below on 2026-12-28. Apple's default size for touch targets is 44×44 px, with a minimum of 28×28.

## Medium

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

## Low

- [x] Every page has the browser title "Gourmedy". Use for example "Pancakes – Gourmedy".
- [x] The start page has a Register button that never works. Remove it.
- [x] With text at 200% on a phone, tables scroll sideways inside their box, which hides the row buttons at first.

## Not reviewed

- Recipe photos of our own: the changes were checked with the photos of the start page.
- VoiceOver, and a real iPhone.
