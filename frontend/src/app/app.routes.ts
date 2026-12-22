import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'review' },
  {
    path: 'review',
    loadComponent: () => import('./features/review/review-page').then((m) => m.ReviewPage),
  },
];
