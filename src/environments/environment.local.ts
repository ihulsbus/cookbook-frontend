// Used by `ng serve --configuration=local` (see angular.json and
// package.json's "start:local" script) to run this app against the
// backend started by cookbook/docker-compose.yml instead of the real
// production API.
export const environment = {
  baseURL: 'http://localhost:4200',
  // Traefik's entrypoint in docker-compose.yml - routes /api/v2/* to
  // each backend service by path (see docker-compose.yml's traefik.*
  // labels).
  backend: 'http://localhost',
  // Static app assets (logo, splash backgrounds) - not served by this
  // compose file, so this stays pointed at the real CDN rather than an
  // empty local MinIO bucket.
  cdn: 'https://s3.gourmedy.com/cbhbe',
  production: false,
  oidc: {
    // The Authentik in cookbook/docker-compose.yml. Log in as demo or
    // friend, see cookbook/DOCKER_SETUP.md.
    domain: 'http://auth.localhost:9100/application/o/cookbook-web/',
    clientId: 'cookbook-web',
  },
  /** Where the admin menu links to. An empty address hides the link. */
  admin: {
    users: 'http://auth.localhost:9100/if/admin/#/identity/users',
    monitoring: '',
  },
};
