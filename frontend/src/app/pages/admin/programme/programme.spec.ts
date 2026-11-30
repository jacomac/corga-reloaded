import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { Subject, merge, of } from 'rxjs';
import { Programme } from '../../../api';
import { LiveUpdates } from '../../../live-updates';
import { AdminProgrammePage } from './programme';

describe('AdminProgrammePage publication toggle', () => {
  let fixture: ComponentFixture<AdminProgrammePage>;
  let http: HttpTestingController;
  let changes: Subject<void>;
  const open = vi.fn();
  const programme: Programme = {
    conferenceName: 'Conference', conferenceTime: 'June 2027', place: 'Berlin',
    published: false, days: [],
  };

  beforeEach(async () => {
    open.mockReset();
    changes = new Subject<void>();
    await TestBed.configureTestingModule({
      imports: [AdminProgrammePage],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: { open } },
        { provide: LiveUpdates, useValue: {
          watch: () => merge(of(undefined), changes),
          refresh: () => changes.next(),
        } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminProgrammePage);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/admin/programme/potential-entries').flush([]);
  });

  afterEach(() => http.verify());

  function button() {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.publish-controls button')!;
  }

  it('uses one button to publish and unpublish, switching only after the server confirms the status', () => {
    expect(button().disabled).toBe(true);
    http.expectOne('/api/admin/programme').flush(programme);
    http.expectOne('/api/admin/programme/published').flush({ published: false });
    fixture.detectChanges();
    expect(button().textContent?.trim()).toBe('Publish');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.publish-controls button')).toHaveLength(1);

    button().click();
    http.expectOne({ method: 'POST', url: '/api/admin/programme/publish' })
      .flush({ ...programme, published: true });
    http.expectOne('/api/admin/programme/published').flush({ published: true });
    fixture.detectChanges();
    expect(button().textContent?.trim()).toBe('Unpublish');

    button().click();
    http.expectOne({ method: 'DELETE', url: '/api/admin/programme/publish' }).flush(null);
    http.expectOne('/api/admin/programme/published').flush({ published: false });
    fixture.detectChanges();
    expect(button().textContent?.trim()).toBe('Publish');
  });

  it('keeps the published state and reports the error when unpublishing fails', () => {
    http.expectOne('/api/admin/programme').flush({ ...programme, published: true });
    http.expectOne('/api/admin/programme/published').flush({ published: true });
    fixture.detectChanges();
    button().click();
    http.expectOne({ method: 'DELETE', url: '/api/admin/programme/publish' })
      .flush({ message: 'Unpublish failed' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(button().textContent?.trim()).toBe('Unpublish');
    expect(open).toHaveBeenCalledWith('Unpublish failed', 'OK', { duration: 6000 });
  });

  it('updates publication status from another tab without overwriting draft inputs', () => {
    http.expectOne('/api/admin/programme').flush(programme);
    http.expectOne('/api/admin/programme/published').flush({ published: false });
    fixture.componentInstance.from = '11:15';
    fixture.componentInstance.duration = '0:45';
    const draft = fixture.componentInstance.prog();

    changes.next();
    http.expectOne('/api/admin/programme/published').flush({ published: true });
    fixture.detectChanges();
    expect(button().textContent?.trim()).toBe('Unpublish');
    expect(fixture.componentInstance.from).toBe('11:15');
    expect(fixture.componentInstance.duration).toBe('0:45');
    expect(fixture.componentInstance.prog()).toBe(draft);

    fixture.destroy();
    changes.next();
    http.expectNone('/api/admin/programme/published');
  });
});
