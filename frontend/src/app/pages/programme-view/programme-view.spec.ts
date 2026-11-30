import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProgrammeView } from './programme-view';

describe('ProgrammeView', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the shared info box when the programme is not published', async () => {
    await TestBed.configureTestingModule({
      imports: [ProgrammeView],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(ProgrammeView);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('corga-confirmation')).toBeNull();

    TestBed.inject(HttpTestingController).expectOne('/api/programme')
      .flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    const status = element.querySelector('corga-confirmation [role="status"]');
    expect(status?.textContent).toContain('The programme has not been published yet.');
    expect(status?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
