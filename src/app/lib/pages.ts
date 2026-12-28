/**
 * The main sections. The shopping list and meal planner have a component, but no route until they work.
 * The icon is a path of 24 by 24, for the tab bar. PrimeIcons only has outlined ones.
 */
export const PAGES = [
  { label: 'Home', path: '/app/home', icon: 'M12 2.5 1.8 11.4a.6.6 0 0 0 .4 1h2.3V20A1.5 1.5 0 0 0 6 21.5h3.5v-6h5v6H18a1.5 1.5 0 0 0 1.5-1.5v-7.6h2.3a.6.6 0 0 0 .4-1Z' },
  { label: 'Recipes', path: '/app/recipes', icon: 'M7 2h12a1 1 0 0 1 1 1v13.5a1 1 0 0 1-1 1H7a1.25 1.25 0 0 0 0 2.5h12a1 1 0 0 1 0 2H7a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Zm2 4.5V8h7V6.5Z' },
  { label: 'Ingredients', path: '/app/ingredients', icon: 'M4 3.7a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm0 6.3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm0 6.3a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM9.5 4.2h11a1.5 1.5 0 0 1 0 3h-11a1.5 1.5 0 0 1 0-3Zm0 6.3h11a1.5 1.5 0 0 1 0 3h-11a1.5 1.5 0 0 1 0-3Zm0 6.3h11a1.5 1.5 0 0 1 0 3h-11a1.5 1.5 0 0 1 0-3Z' },
];
