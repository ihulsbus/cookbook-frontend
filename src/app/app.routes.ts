import { Routes } from '@angular/router';
import { authGuard } from './lib/auth/auth.guard';
import { canEditGuard } from './lib/auth/can-edit.guard';
import type { RecipeEditComponent } from './screens/recipe-edit/recipe-edit.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./screens/splashscreen/splashscreen.component').then(m => m.SplashscreenComponent),
  },
  {
    path: 'loggedout',
    loadComponent: () => import('./screens/logoff/logoff.component').then(m => m.LogoffComponent),
  },
  {
    path: 'app',
    loadComponent: () => import('./cookbook/cookbook.component').then(m => m.CookbookComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'home',
        loadComponent: () => import('./screens/home/home.component').then(m => m.HomeComponent),
      },
      {
        path: 'recipes',
        loadComponent: () => import('./screens/recipe-browser/recipe-browser.component').then(m => m.RecipeBrowserComponent),
      },
      {
        path: 'recipes/:id',
        loadComponent: () => import('./screens/recipe-detail/recipe-detail.component').then(m => m.RecipeDetailComponent),
      },
      {
        path: 'recipes/:id/edit',
        canActivate: [canEditGuard],
        canDeactivate: [(screen: RecipeEditComponent) => screen.canLeave()],
        loadComponent: () => import('./screens/recipe-edit/recipe-edit.component').then(m => m.RecipeEditComponent),
      },
      {
        path: 'ingredients',
        loadComponent: () => import('./screens/ingredients/ingredients.component').then(m => m.IngredientsComponent),
      },
      {
        path: 'ingredients/units',
        loadComponent: () => import('./screens/units/units.component').then(m => m.UnitsComponent),
      },
      {
        path: 'trash',
        loadComponent: () => import('./screens/trash/trash.component').then(m => m.TrashComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./screens/profile/profile.component').then(m => m.ProfileComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
