import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { SubmitPaperPage } from './submit-paper';

describe('SubmitPaperPage', () => {
  let fixture: ComponentFixture<SubmitPaperPage>;
  let clipboardDescriptor: PropertyDescriptor | undefined;
  const writeText = vi.fn<(text: string) => Promise<void>>();
  const open = vi.fn();

  beforeEach(async () => {
    clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    writeText.mockReset().mockResolvedValue(undefined);
    open.mockReset();
    await TestBed.configureTestingModule({
      imports: [SubmitPaperPage],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: { open } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SubmitPaperPage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/config').flush({ name: 'Example Conference', submissionsOpen: true });
    http.expectOne('/api/countries').flush([]);
    vi.useFakeTimers();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    else Reflect.deleteProperty(navigator, 'clipboard');
    TestBed.inject(HttpTestingController).verify();
  });

  function passwordInputs() {
    const element = fixture.nativeElement as HTMLElement;
    return ['password', 'password2'].map((name) =>
      element.querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!);
  }

  it('shows password help on tap without submitting the form or leaving an overlapping hint', () => {
    const element = fixture.nativeElement as HTMLElement;
    const help = element.querySelector<HTMLButtonElement>('button[aria-label="Password help"]')!;
    expect(help.type).toBe('button');
    expect(element.querySelector('mat-hint')).toBeNull();

    help.focus();
    help.click();
    vi.advanceTimersByTime(0);
    fixture.detectChanges();

    expect(document.querySelector('[role="tooltip"]')?.textContent)
      .toContain('Needed to modify your submission later');
    expect(document.activeElement).toBe(help);
  });

  it('fills and copies a valid password, then masks both fields after exactly one minute', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const button = Array.from(element.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Generate password'))!;
    expect(button.type).toBe('button');
    button.click();
    await Promise.resolve();
    fixture.detectChanges();

    const password = fixture.componentInstance.form.controls.paper.controls.password.value!;
    expect(password).toMatch(/^[A-Za-z0-9_-]{8}$/);
    expect(passwordInputs().map((input) => input.value)).toEqual([password, password]);
    expect(passwordInputs().map((input) => input.type)).toEqual(['text', 'text']);
    expect(writeText).toHaveBeenCalledWith(password);
    expect(open).toHaveBeenCalledWith('Proposed password copied to clipboard', 'OK', { duration: 4000 });

    vi.advanceTimersByTime(59_999);
    fixture.detectChanges();
    expect(passwordInputs().every((input) => input.type === 'text')).toBe(true);
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(passwordInputs().every((input) => input.type === 'password')).toBe(true);
    expect(passwordInputs().map((input) => input.value)).toEqual([password, password]);
  });

  it('restarts the visibility timer when another password is generated', async () => {
    await fixture.componentInstance.generatePassword();
    vi.advanceTimersByTime(30_000);
    await fixture.componentInstance.generatePassword();
    vi.advanceTimersByTime(30_000);
    fixture.detectChanges();
    expect(passwordInputs().every((input) => input.type === 'text')).toBe(true);
    vi.advanceTimersByTime(30_000);
    fixture.detectChanges();
    expect(passwordInputs().every((input) => input.type === 'password')).toBe(true);
  });

  it('lets each password be revealed and hidden independently after the automatic masking', async () => {
    await fixture.componentInstance.generatePassword();
    vi.advanceTimersByTime(60_000);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = (label: string) => {
      const button = element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
      expect(button.type).toBe('button');
      button.click();
      fixture.detectChanges();
    };

    toggle('Show password');
    expect(passwordInputs().map((input) => input.type)).toEqual(['text', 'password']);
    toggle('Show repeated password');
    expect(passwordInputs().map((input) => input.type)).toEqual(['text', 'text']);
    toggle('Hide password');
    expect(passwordInputs().map((input) => input.type)).toEqual(['password', 'text']);
    toggle('Hide repeated password');
    expect(passwordInputs().map((input) => input.type)).toEqual(['password', 'password']);
    expect(element.querySelector('button[aria-label="Show password"]')?.getAttribute('aria-pressed')).toBe('false');
  });

  it.each(['denied', 'unavailable'])('keeps the password usable and reports %s clipboard access', async (failure) => {
    if (failure === 'denied') writeText.mockRejectedValue(new Error('Permission denied'));
    else Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });

    await fixture.componentInstance.generatePassword();
    fixture.detectChanges();

    expect(passwordInputs().every((input) => input.type === 'text' && input.value.length === 8)).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toContain('Could not copy the generated password. Please copy it manually.');
  });

  it('does not offer password generation when editing an existing submission', () => {
    fixture.componentInstance.editing.set(true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).not.toContain('Generate password');
  });

  it('replaces submission and update controls with the configured deadline message when closed', () => {
    fixture.componentInstance.config.update((config) => config ? { ...config, submissionsOpen: false } : config);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('corga-info-box')?.textContent)
      .toContain('Submission Deadline reached. Paper submissions to the Example Conference are no longer possible.');
    expect(element.querySelector('form')).toBeNull();
    expect(element.textContent).not.toContain('Load submission');
  });

  it('labels the paper upload as required only for new submissions', () => {
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('input[type="file"]')!;
    const label = element.querySelector('label[for="paper-file"]')!;
    expect(label.textContent).toContain('Upload paper');
    expect(label.textContent).toContain('*');
    expect(input.required).toBe(true);
    expect(element.querySelector('.paper-file-status')?.textContent).toBe('or drop it here');

    fixture.componentInstance.editing.set(true);
    fixture.detectChanges();
    expect(input.required).toBe(false);
    expect(label.textContent).not.toContain('*');
  });

  it('shows the chosen filename and stores the file for submission', () => {
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('input[type="file"]')!;
    const paper = new File(['Paper content'], 'research.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { configurable: true, value: [paper] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.file).toBe(paper);
    expect(element.querySelector('.paper-file-status')?.textContent).toBe('research.pdf');
  });
});
