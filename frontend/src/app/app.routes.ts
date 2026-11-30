import { Routes } from '@angular/router';
import { adminGuard } from './api';
import { HomePage } from './home';
import { SubmitPaperPage } from './submit-paper';
import { RegistrationPage } from './registration';
import { ProgrammeView } from './programme-view';
import { ReviewFormPage, ReviewListPage } from './review';
import {
  AdminLoginPage, AdminPapersPage, AdminParticipantsPage, AdminRankingPage, AdminReviewersPage, AdminViewsPage,
} from './admin';
import { AdminProgrammePage, AdminSpeechesPage } from './admin-programme';

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'submit', component: SubmitPaperPage },
  { path: 'register', component: RegistrationPage },
  { path: 'programme', component: ProgrammeView },
  { path: 'review/:id', component: ReviewListPage },
  { path: 'review/:id/paper/:paperId', component: ReviewFormPage },
  { path: 'admin/login', component: AdminLoginPage },
  {
    path: 'admin', canActivate: [adminGuard], children: [
      { path: '', pathMatch: 'full', redirectTo: 'papers' },
      { path: 'papers', component: AdminPapersPage },
      { path: 'reviewers', component: AdminReviewersPage },
      { path: 'participants', component: AdminParticipantsPage },
      { path: 'ranking', component: AdminRankingPage },
      { path: 'views', component: AdminViewsPage },
      { path: 'programme', component: AdminProgrammePage },
      { path: 'speeches', component: AdminSpeechesPage },
    ],
  },
  { path: '**', redirectTo: '' },
];
