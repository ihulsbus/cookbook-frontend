export const environment = {
  baseURL: 'http://localhost:4200',
  // The dev server passes /api on to the live API, see proxy.conf.mjs.
  backend: 'http://localhost:4200',
  cdn: 'https://s3.gourmedy.com/cbhbe',
  production: false,
  oidc: {
    domain: 'https://auth.gourmedy.com/application/o/cookbook-web/',
    clientId: 'cookbook-web',
  },
  /** Where the admin menu links to. An empty address hides the link. */
  admin: {
    users: 'https://auth.gourmedy.com/if/admin/#/identity/users',
    monitoring: '',
  },
};
