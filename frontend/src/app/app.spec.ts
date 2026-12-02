import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './shell/app';
import { HomePage } from './pages/home/home';
import { Config, Paper } from './api';
import { RegistrationPage } from './pages/registration/registration';
import { SubmitPaperPage } from './pages/submit-paper/submit-paper';

const conference: Config = {
  name: 'Conference on Discovery',
  organizingInstitution: 'Research Institute',
  place: 'Berlin',
  time: '1-3 June 2027',
  deadlineForPaperSubmissions: 'End of March',
  deadlineForReviews: '1 April 2027',
  notificationOfAcceptance: '15 April 2027',
  registrationFee: '250 EUR',
  registrationFeeStudent: '120 EUR',
  submissionsOpen: true,
  paymentMethods: ['Invoice'],
  registrationOptions: [],
  allowedFileExtensions: ['pdf'],
  contactEmail: 'conference@example.org',
};

describe('Submission confirmations', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegistrationPage, SubmitPaperPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function loadConfig() {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/config').flush(conference);
    http.expectOne('/api/countries').flush([]);
  }

  it('replaces the registration form with the shared accessible confirmation after success', () => {
    const fixture = TestBed.createComponent(RegistrationPage);
    fixture.detectChanges();
    loadConfig();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('corga-info-box')).toBeNull();
    fixture.componentInstance.save();
    TestBed.inject(HttpTestingController).expectOne('/api/registrations').flush({});
    fixture.detectChanges();

    const status = element.querySelector('corga-info-box [role="status"]');
    expect(status?.textContent).toContain('Thank you for your registration!');
    expect(status?.textContent).toContain('A confirmation has been sent to your e-mail address.');
    expect(status?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('form')).toBeNull();
  });

  it.each([false, true])('shows the shared paper confirmation when editing is %s', (editing) => {
    const fixture = TestBed.createComponent(SubmitPaperPage);
    fixture.detectChanges();
    loadConfig();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('corga-info-box')).toBeNull();
    const paper: Paper = {
      paperId: 1, title: '<Research & discovery>', authors: 'A. Researcher',
      acronym: '', paperAbstract: 'Abstract', submissionTime: '', submittingPersonId: 1,
      paperFile: 'paper.pdf', lastUpdate: '',
    };
    fixture.componentInstance.editing.set(editing);
    fixture.componentInstance.done.set(paper);
    fixture.detectChanges();

    const status = element.querySelector('corga-info-box [role="status"]');
    expect(status?.textContent).toContain(`Your paper "${paper.title}" has been ${editing ? 'updated' : 'submitted'}.`);
    expect(status?.textContent).toContain('A confirmation has been sent to your e-mail address.');
    expect(status?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(status?.querySelector('research')).toBeNull();
    expect(element.querySelector('form')).toBeNull();
  });
});

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('renders the shared conference header, navigation, and organiser contact', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/config').flush(conference);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent;
    expect(text).toContain('Submit paper');
    expect(text).toContain('Programme');
    expect(element.querySelector('header')?.textContent).toContain(conference.name);
    expect(element.querySelector('footer')?.textContent).toContain(conference.organizingInstitution);
    expect(element.querySelector('footer a[href^="mailto:"]')?.getAttribute('href'))
      .toBe('mailto:conference%40example.org?subject=%5BConference%20on%20Discovery%5D');
    expect(element.querySelector('main')?.id).toBe('main-content');
  });
});

describe('HomePage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows configured details and participation links without assuming ISO dates', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/config').flush(conference);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain(conference.name);
    expect(element.textContent).toContain('End of March');
    expect(element.textContent).toContain('250 EUR');
    expect(element.querySelector('a[href="/submit"]')).not.toBeNull();
    expect(element.querySelector('a[href="/register"]')).not.toBeNull();
    expect(element.querySelector('a[href="/programme"]')).not.toBeNull();
  });

  it('explains a failed configuration request and allows retrying', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/config').flush({ message: 'Conference unavailable' }, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Conference unavailable');
    element.querySelector<HTMLButtonElement>('button')!.click();
    http.expectOne('/api/config').flush(conference);
    await fixture.whenStable();
    expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(element.textContent).toContain(conference.name);
  });
});
