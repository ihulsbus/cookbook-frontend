// `npm start` sends the app's API calls through the dev server to the live API.
// The live API only accepts requests from https://gourmedy.com and answers 403
// to a browser on http://localhost:4200.
export default {
  '/api': {
    target: 'https://api.gourmedy.com',
    changeOrigin: true,
    headers: { origin: 'https://gourmedy.com' },
  },
};
