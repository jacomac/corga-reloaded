import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject, merge, of } from 'rxjs';
import { LiveUpdates } from '../../live-updates';
import { Programme } from '../../api';
import { ProgrammeView } from './programme-view';

describe('ProgrammeView', () => {
  let changes: Subject<void>;

  beforeEach(() => {
    changes = new Subject<void>();
    TestBed.configureTestingModule({
      imports: [ProgrammeView],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: LiveUpdates, useValue: {
          watch: () => merge(of(undefined), changes),
          refresh: () => changes.next(),
        } },
      ],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the shared info box when the programme is not published', async () => {
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(ProgrammeView);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('corga-info-box')).toBeNull();

    TestBed.inject(HttpTestingController).expectOne('/api/programme')
      .flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    const status = element.querySelector('corga-info-box [role="status"]');
    expect(status?.textContent).toContain('The programme has not been published yet.');
    expect(status?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('reacts to publication, unpublication and republication without recreating the page', async () => {
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(ProgrammeView);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const programme: Programme = {
    conferenceName: 'First programme', conferenceTime: 'June 2027', place: 'Berlin',
    published: true, days: [],
    };
    http.expectOne('/api/programme').flush(programme);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('First programme');

    changes.next();
    http.expectOne('/api/programme').flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(element.textContent).not.toContain('First programme');
    expect(element.textContent).toContain('The programme has not been published yet.');

    changes.next();
    http.expectOne('/api/programme').flush({ ...programme, conferenceName: 'Updated programme' });
    fixture.detectChanges();
    expect(element.textContent).toContain('Updated programme');
    expect(element.querySelector('corga-info-box')).toBeNull();

    fixture.destroy();
    changes.next();
    http.expectNone('/api/programme');
  });

  it('reports refresh errors without claiming unpublication and recovers on the next change', async () => {
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(ProgrammeView);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/programme')
    .flush({ message: 'Temporarily unavailable' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Temporarily unavailable');
    expect(element.textContent).not.toContain('The programme has not been published yet.');

    element.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    http.expectOne('/api/programme').flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(element.textContent).toContain('The programme has not been published yet.');
  });
});
