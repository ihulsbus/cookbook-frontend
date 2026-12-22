[![Sonar scan](https://github.com/ihulsbus/cookbook-frontend/actions/workflows/sonar-scan.yml/badge.svg?branch=master)](https://github.com/ihulsbus/cookbook-frontend/actions/workflows/sonar-scan.yml)
# Cookbook Frontend
This project is now live at https://gourmedy.com

Angular 21 with [PrimeNG](https://primeng.org) components and [Tailwind CSS](https://tailwindcss.com) 4.

## Getting started

Use Node 24 (`nvm use`), then run `npm ci`.

| Command | What it does |
| --- | --- |
| `npm start` | Serves the app on http://localhost:4200 against the live API |
| `npm run start:local` | The same, against the backend running in Docker on `http://localhost` |
| `npm run build` | Builds into `dist/` |
| `npm test` | Runs the unit tests with [Vitest](https://vitest.dev) |
| `npm run lint` | Runs ESLint |
| `npm run gen:api` | Regenerates `src/app/lib/api-client` from the OpenAPI specification on the backend's master branch. Do not edit that folder by hand |

Logging in always goes through Authentik (`auth.gourmedy.com`), also with `start:local`.

## Styling

Use Tailwind classes in the templates. `src/styles.css` sets the font and the order of the style layers, and
`src/app/themePreset.ts` the colours of PrimeNG. The `tailwindcss-primeui` plugin adds those colours to Tailwind, for
example `text-muted-color` and `border-surface`.

## Upgrading

PrimeNG 21 is the last version under the MIT licence. Version 22 needs a licence key, so check that before upgrading.
