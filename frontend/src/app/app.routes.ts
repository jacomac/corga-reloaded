import { Routes } from '@angular/router';
import { adminGuard } from './api';
import { HomePage } from './pages/home/home';
import { SubmitPaperPage } from './pages/submit-paper/submit-paper';
import { RegistrationPage } from './pages/registration/registration';
import { ProgrammeView } from './pages/programme-view/programme-view';
import { ReviewFormPage } from './pages/review-form/review-form';
import { ReviewListPage } from './pages/review-list/review-list';
import { AdminLoginPage } from './pages/admin/login/login';
import { AdminPapersPage } from './pages/admin/papers/papers';
import { AdminParticipantsPage } from './pages/admin/participants/participants';
import { AdminRankingPage } from './pages/admin/ranking/ranking';
import { AdminReviewersPage } from './pages/admin/reviewers/reviewers';
import { AdminViewsPage } from './pages/admin/views/views';
import { AdminProgrammePage } from './pages/admin/programme/programme';
import { AdminSpeechesPage } from './pages/admin/speeches/speeches';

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
