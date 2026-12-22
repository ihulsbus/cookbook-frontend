// Against the docker-compose stack of the backend: npm run start:local
export const environment = {
  baseURL: 'http://localhost:4200',
  backend: 'http://localhost',
  cdn: 'https://s3.gourmedy.com/cbhbe',
  production: false,
  oidc: {
    domain: 'https://auth.gourmedy.com/application/o/cookbook-web/',
    clientId: 'cookbook-web',
  },
};
