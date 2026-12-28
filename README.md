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
| `npm run e2e` | Runs the end-to-end tests, see below |
| `npm run lint` | Runs ESLint |
| `npm run gen:api` | Regenerates `src/app/lib/api-client` from the OpenAPI specification on the backend's master branch. Do not edit that folder by hand |

`npm start` works on the live data, and you log in with your own account on `auth.gourmedy.com`. The dev server passes the
API calls on (`proxy.conf.mjs`), because the live API refuses requests that come straight from `localhost`.

`npm run start:local` uses the Authentik in the backend's compose file. Log in as `demo` or `friend`, see its
`DOCKER_SETUP.md`.

## End-to-end tests

[Playwright](https://playwright.dev) runs the app in Chromium against the real backend in Docker. The tests bring their
own Authentik with two test users, so they never touch the live one.

```bash
npx playwright install chromium   # first time only
npm run e2e:up                    # starts the backend, which takes a few minutes the first time
npm run e2e
npm run e2e:down                  # stops the backend and deletes its data
```

- The backend's compose file comes from `../backend`. Set `BACKEND_DIR` if your checkout is somewhere else.
- Ports 80, 4200 and 9100 must be free, so stop `npm start` and the backend's own stack first.
- The backend runs the images that are published for its master branch, not your local changes.
- `e2e/docker-compose.yml` describes what differs from the backend's own stack.
- Images are not covered: the stack has no S3 storage.

## Production

Every merge to master publishes `ghcr.io/ihulsbus/cookbook-frontend:master` (`Dockerfile`, `nginx.conf`). The backend's
`docker-compose.prod.yml` runs it on https://gourmedy.com, see its `PRODUCTION.md`. The addresses of the API, Authentik
and the pictures are part of the build: `src/environments/environment.prod.ts`.

## Styling

Use Tailwind classes in the templates. `src/styles.css` sets the font and the order of the style layers, and
`src/app/themePreset.ts` the colours of PrimeNG. The `tailwindcss-primeui` plugin adds those colours to Tailwind, for
example `text-muted-color` and `border-surface`.

## Upgrading

PrimeNG 21 is the last version under the MIT licence. Version 22 needs a licence key, so check that before upgrading.
