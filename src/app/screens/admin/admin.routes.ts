import { Routes } from '@angular/router';
import { IngredientsComponent } from '../ingredients/ingredients.component';
import { AdminComponent } from './admin.component';
import { ChangesComponent } from './changes/changes.component';
import { NamedListComponent } from './named-list/named-list.component';
import { ProblemsComponent } from './problems/problems.component';
import { UnitsComponent } from './units/units.component';

/** The admin area. Only admins download it. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminComponent,
    children: [
      { path: '', pathMatch: 'full', component: ProblemsComponent },
      { path: 'ingredients', title: 'Ingredients', component: IngredientsComponent },
      { path: 'units', title: 'Units', component: UnitsComponent },
      { path: 'tags', title: 'Tags', component: NamedListComponent, data: { kind: 'tag' } },
      { path: 'categories', title: 'Categories', component: NamedListComponent, data: { kind: 'category' } },
      { path: 'cuisines', title: 'Cuisines', component: NamedListComponent, data: { kind: 'cuisine' } },
      { path: 'changes', title: 'Change log', component: ChangesComponent },
      { path: '**', redirectTo: '' },
    ],
  },
];
