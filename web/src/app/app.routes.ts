import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./learn/subject-list.component').then((m) => m.SubjectListComponent) },
  { path: 'subjects/:subject', loadComponent: () => import('./learn/course-page.component').then((m) => m.CoursePageComponent) },
  {
    path: 'subjects/:subject/sessions/:session',
    loadComponent: () => import('./learn/session-page.component').then((m) => m.SessionPageComponent),
  },
  { path: 'review', loadComponent: () => import('./review/review-page.component').then((m) => m.ReviewPageComponent) },
  { path: 'cap', loadComponent: () => import('./cap/cap-page.component').then((m) => m.CapPageComponent) },
  { path: 'cap/days/:day', loadComponent: () => import('./cap/cap-day-page.component').then((m) => m.CapDayPageComponent) },
  { path: 'cap/later', loadComponent: () => import('./cap/cap-later-page.component').then((m) => m.CapLaterPageComponent) },
  { path: 'cap/settings', loadComponent: () => import('./cap/cap-settings-page.component').then((m) => m.CapSettingsPageComponent) },
  { path: 'profile', loadComponent: () => import('./progress/profile-page.component').then((m) => m.ProfilePageComponent) },
  { path: 'ranks', loadComponent: () => import('./progress/ranks-page.component').then((m) => m.RanksPageComponent) },
  { path: 'pair', loadComponent: () => import('./pair/pair-page.component').then((m) => m.PairPageComponent) },
  { path: '**', redirectTo: '' },
];
