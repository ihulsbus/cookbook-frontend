export const environment = {
  baseURL: 'https://gourmedy.com',
  backend: 'https://api.gourmedy.com',
  cdn: 'https://s3.gourmedy.com/cbhbe',
  production: true,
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
