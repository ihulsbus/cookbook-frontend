// Used by the e2e tests: the backend and the Authentik that e2e/stack.sh starts.
export const environment = {
  baseURL: 'http://localhost:4200',
  backend: 'http://localhost',
  // Not served: the tests must not depend on the real CDN.
  cdn: 'http://localhost:4200/assets',
  production: false,
  oidc: {
    domain: 'http://auth.localhost:9100/application/o/cookbook-web/',
    clientId: 'cookbook-web',
  },
};
