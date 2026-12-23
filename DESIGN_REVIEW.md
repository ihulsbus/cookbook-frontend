# Design review: open findings

_Reviewed on 2026-12-22 against Apple's Human Interface Guidelines, at commit `6eb2231`._

The critical and high findings were fixed in pull request #26. What is left is below, in suggested order. Apple's
default size for touch targets is 44×44 px, with a minimum of 28×28.

## Medium

- [ ] **Screen readers miss some names.** Dropdowns (cuisine, difficulty, unit) announce their value instead of their
  label, and the close button of every dialog has no name. Found by the e2e tests, after the review.
- [ ] **No dark mode.** The app stays white when the system is dark. `themePreset.ts` already has a dark colour scheme,
  but `app.config.ts` turns it off (`darkModeSelector: 'none'`). The status colours added in #26 cover light mode only,
  and the black logo needs a light version.
- [ ] **Small touch targets on phones.** Row buttons in tables are 32×32 px, checkboxes 20×20 and the text editor's
  buttons 28×24.
- [ ] **Two of the five tabs lead nowhere.** Shopping Lists and Mealplanner only say "coming later". Hide them until they
  work (KIT-59).
- [ ] **Navigation is hidden on phones** behind a menu button. With three working sections, a tab bar at the bottom fits.
- [ ] **Difficulty is a bare number** from 1 to 5, in `recipe-edit`. Use words, such as "Easy".
- [ ] **Missing photos dominate the recipe grid.** The dark grey placeholder is the heaviest thing on the page. Use a light
  tint, for example with the recipe's initial.
- [ ] **Recipes are hard to follow while cooking.** On a phone the ingredients start 736 px down an 812 px screen, and the
  steps are 16 px text. Make the photo smaller and the steps larger.
- [ ] **No style of its own.** Black, white and rounded outlined buttons could belong to any admin tool. Make food
  photography the signature, starting from the slanted photo on the recipe page, and keep the rest quiet.

## Low

- [ ] Every page has the browser title "Gourmedy". Use for example "Pancakes – Gourmedy".
- [ ] Capitalisation is mixed: "Shopping Lists" next to "Add step".
- [ ] The start page has a Register button that never works. Remove it.
- [ ] With text at 200% on a phone, tables scroll sideways inside their box, which hides the row buttons at first.

## Not reviewed

- The real logo and recipe photos: the image server returned 404.
- VoiceOver, and a real iPhone.
