import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { HomePage } from './home';
import { Config } from './api';

const conference: Config = {
  name: 'Conference on Discovery',
  organizingInstitution: 'Research Institute',
  place: 'Berlin',
  time: '1-3 June 2027',
  closingDate: 'End of March',
  deadlineForReviews: '1 April 2027',
  notificationOfAcceptance: '15 April 2027',
  registrationFee: '250 EUR',
  registrationFeeStudent: '120 EUR',
  paymentMethods: ['Invoice'],
  registrationOptions: [],
  allowedFileExtensions: ['pdf'],
  contactEmail: 'conference@example.org',
};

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
