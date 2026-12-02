import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';

export interface Country { id: number; country: string; }
export interface Config {
  name: string; organizingInstitution: string; place: string; time: string; deadlineForPaperSubmissions: string;
  deadlineForReviews: string; notificationOfAcceptance: string; registrationFee: string;
  registrationFeeStudent: string; submissionsOpen: boolean; paymentMethods: string[]; registrationOptions: string[];
  allowedFileExtensions: string[];
  contactEmail?: string;
}
export interface PersonInput {
  personTitle?: string; firstName: string; lastName: string; organization: string; department?: string;
  streetPO: string; zipCode: string; city: string; countryId: number; email: string; phone?: string;
  fax?: string; gender: string;
}
export interface Person extends Omit<PersonInput, 'countryId'> {
  personId: number; countryId: number | null; country: string; paymentMethod: string; entryDate: string;
}
export interface Paper {
  paperId: number; authors: string; title: string; acronym: string; paperAbstract: string;
  submissionTime: string; submittingPersonId: number; paperFile: string; lastUpdate: string;
}
export interface PaperInput { authors: string; title: string; acronym?: string; paperAbstract: string; password: string; }
export interface ReviewSummary {
  reviewId: number; reviewerId: number; reviewerName: string; progressStatusId: number; status: string;
  overallGrade: number | null;
}
export interface PaperOverview { paper: Paper; submitterName: string; submitterEmail: string; reviews: ReviewSummary[]; }
export interface Reviewer { personId: number; firstName: string; lastName: string; email: string; organization: string; status: string; }
export interface Option { optionNumber: number; optionName: string; optionValue: string; }
export interface Participant { person: Person; roles: number[]; options: Option[]; }
export interface PredefinedAnswer { id: number; answer: string; }
export interface Question { id: number; question: string; answers: PredefinedAnswer[]; }
export interface ReviewAnswer { questionId: number; answerId: number | null; text: string | null; }
export interface ReviewForm {
  reviewId: number; paperId: number; progressStatusId: number; detailedCommentsToTheAuthor: string;
  additionalCommentsToTheOrganisers: string; overallGrade: number | null; answers: ReviewAnswer[];
}
export interface ReviewerPaper { paper: Paper; reviewId: number; progressStatusId: number; status: string; }
export interface PaperReview { paper: Paper; form: ReviewForm; questions: Question[]; }
export interface RankingRow {
  paperId: number; title: string; reviewStatus: string; overallGrade: number | null;
  detailedComments: string; commentsToOrganisers: string; reviewedBy: string;
}
export interface ProgrammeEntry {
  id: number; from: string; to: string; presenter: string; title: string; entryType: string;
  refId: number | null; dayId: number;
}
export interface Day { dayId: number; name: string; heading: string | null; }
export interface Programme {
  conferenceName: string; conferenceTime: string; place: string; published: boolean;
  days: { day: Day; entries: ProgrammeEntry[] }[];
}
export interface PotentialEntry { id: number; type: string; title: string; presenter: string; }
export interface InvitedSpeech {
  speechId: number; title: string; speakers: string; speechAbstract: string; contactPersonId: number | null;
  contactEmail: string | null;
}
export interface TableResult { name: string; columns: string[]; rows: any[][]; }
export interface EntryDetails { entryType: string; title: string; presenter: string; abstractText: string; }

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly key = 'corga-admin';
  readonly loggedIn = signal(!!sessionStorage.getItem(this.key));
  private http = inject(HttpClient);

  header(): string | null { return sessionStorage.getItem(this.key); }

  async login(user: string, password: string): Promise<boolean> {
    const value = 'Basic ' + btoa(unescape(encodeURIComponent(user + ':' + password)));
    sessionStorage.setItem(this.key, value);
    try {
      await new Promise((ok, fail) => this.http.get('/api/admin/ping', { responseType: 'text' }).subscribe({ next: ok, error: fail }));
      this.loggedIn.set(true);
      return true;
    } catch {
      this.logout();
      return false;
    }
  }

  logout() { sessionStorage.removeItem(this.key); this.loggedIn.set(false); }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const h = inject(Auth).header();
  return next(h && req.url.startsWith('/api/admin') ? req.clone({ setHeaders: { Authorization: h } }) : req);
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.loggedIn() ? true : inject(Router).createUrlTree(['/admin/login']);
};

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  config = () => this.http.get<Config>('/api/config');
  countries = () => this.http.get<Country[]>('/api/countries');

  submitPaper(data: unknown, file: File) {
    return this.http.post<Paper>('/api/papers', this.form(data, file));
  }
  access = (password: string) => this.http.post<{ paper: Paper; person: Person }>('/api/papers/access', { password });
  updatePaper(id: number, password: string, data: unknown, file: File | null) {
    return this.http.put<Paper>(`/api/papers/${id}`, this.form(data, file), { headers: { 'X-Paper-Password': password } });
  }
  register = (req: unknown) => this.http.post<Person>('/api/registrations', req);
  programme = () => this.http.get<Programme>('/api/programme', { observe: 'response' });
  entryDetails = (id: number) => this.http.get<EntryDetails>(`/api/programme/entries/${id}`);

  private form(data: unknown, file: File | null) {
    const f = new FormData();
    f.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    if (file) f.append('file', file);
    return f;
  }

  // review
  private rh = (token: string) => ({ headers: { 'X-Review-Token': token } });
  reviewPapers = (id: number, token: string) => this.http.get<ReviewerPaper[]>(`/api/review/${id}/papers`, this.rh(token));
  reviewForm = (id: number, paper: number, token: string) =>
    this.http.get<PaperReview>(`/api/review/${id}/papers/${paper}`, this.rh(token));
  saveReview = (id: number, paper: number, token: string, body: unknown) =>
    this.http.put<ReviewForm>(`/api/review/${id}/papers/${paper}`, body, this.rh(token));

  // admin
  adminPapers = () => this.http.get<PaperOverview[]>('/api/admin/papers');
  deletePaper = (id: number) => this.http.delete(`/api/admin/papers/${id}`);
  notifyAcceptance = (id: number, accepted: boolean, message: string) =>
    this.http.post(`/api/admin/papers/${id}/notify-acceptance`, { accepted, message });
  reviewers = () => this.http.get<Reviewer[]>('/api/admin/reviewers');
  createReviewer = (p: PersonInput) => this.http.post<Reviewer>('/api/admin/reviewers', p);
  deleteReviewer = (id: number) => this.http.delete(`/api/admin/reviewers/${id}`);
  notifyReviewers = (ids: number[]) => this.http.post('/api/admin/reviewers/notify', { reviewerIds: ids });
  reviewerLink = (id: number) => this.http.get<{ link: string }>(`/api/admin/reviewers/${id}/link`);
  assign = (reviewerId: number, paperId: number) => this.http.post('/api/admin/assignments', { reviewerId, paperId });
  unassign = (reviewerId: number, paperId: number) =>
    this.http.delete('/api/admin/assignments', { params: { reviewerId, paperId } });
  ranking = () => this.http.get<RankingRow[]>('/api/admin/ranking');
  participants = () => this.http.get<Participant[]>('/api/admin/participants');
  updateParticipant = (id: number, p: PersonInput) => this.http.put<Participant>(`/api/admin/participants/${id}`, p);
  deleteParticipant = (id: number) => this.http.delete(`/api/admin/participants/${id}`);
  views = () => this.http.get<string[]>('/api/admin/views');
  view = (name: string) => this.http.get<TableResult>(`/api/admin/views/${encodeURIComponent(name)}`);

  /** Downloads a protected file (the Authorization header is added by the interceptor). */
  download(url: string, filename: string) {
    this.http.get(url, { responseType: 'blob' }).subscribe((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }

  // programme publisher
  progPreview = () => this.http.get<Programme>('/api/admin/programme');
  publicationState = () => this.http.get<{ published: boolean }>('/api/admin/programme/published');
  potential = () => this.http.get<PotentialEntry[]>('/api/admin/programme/potential-entries');
  addEntry = (e: unknown) => this.http.post<Programme>('/api/admin/programme/entries', e);
  updateEntry = (id: number, e: unknown) => this.http.put<Programme>(`/api/admin/programme/entries/${id}`, e);
  deleteEntry = (id: number) => this.http.delete<Programme>(`/api/admin/programme/entries/${id}`);
  setHeading = (id: number, name: string, heading: string) =>
    this.http.put<Day[]>(`/api/admin/programme/days/${id}`, { name, heading });
  publish = () => this.http.post<Programme>('/api/admin/programme/publish', {});
  unpublish = () => this.http.delete('/api/admin/programme/publish');
  speeches = () => this.http.get<InvitedSpeech[]>('/api/admin/programme/speeches');
  saveSpeech = (id: number | null, s: unknown) => id
    ? this.http.put<InvitedSpeech[]>(`/api/admin/programme/speeches/${id}`, s)
    : this.http.post<InvitedSpeech[]>('/api/admin/programme/speeches', s);
  deleteSpeech = (id: number) => this.http.delete<InvitedSpeech[]>(`/api/admin/programme/speeches/${id}`);
}

export function errorText(e: any): string {
  return e?.error?.message ?? (e?.status === 401 ? 'Not authorised' : e?.message ?? 'Unexpected error');
}
