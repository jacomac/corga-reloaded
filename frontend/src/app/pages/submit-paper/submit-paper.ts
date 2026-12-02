import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Api, Country, Config, Paper, errorText } from '../../api';
import { PersonForm, personGroup } from '../../shared/person-form/person-form';
import { InfoBox } from '../../shared/info-box/info-box';

@Component({
  imports: [ReactiveFormsModule, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatTooltipModule, PersonForm, InfoBox],
  templateUrl: './submit-paper.html',
  styleUrl: './submit-paper.scss',
})
export class SubmitPaperPage implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private api = inject(Api);
  private snack = inject(MatSnackBar);
  countries = signal<Country[]>([]);
  config = signal<Config | null>(null);
  submissionClosedMessage = signal<string | null>(null);
  editing = signal(false);
  paper = signal<Paper | null>(null);
  done = signal<Paper | null>(null);
  busy = signal(false);
  passwordVisible = signal(false);
  repeatPasswordVisible = signal(false);
  file: File | null = null;
  private password = '';
  private passwordVisibilityTimer?: ReturnType<typeof setTimeout>;

  person = personGroup(this.fb);
  form = this.fb.group({
    person: this.person,
    paper: this.fb.group({
      authors: ['', Validators.required], title: ['', Validators.required], acronym: [''],
      paperAbstract: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(8)]],
      password2: [''],
    }, { validators: (g) => g.get('password')!.value === g.get('password2')!.value ? null : { mismatch: true } }),
    dataProtectionAccepted: [false, Validators.requiredTrue],
  });

  ngOnInit() {
    this.api.countries().subscribe((c) => this.countries.set(c));
    this.api.config().subscribe((c) => this.config.set(c));
  }

  ngOnDestroy() {
    this.hidePassword();
  }

  submissionClosed() {
    return this.config()?.submissionsOpen === false || this.submissionClosedMessage() !== null;
  }

  submissionDeadlineMessage() {
    return this.submissionClosedMessage()
      ?? `Submission Deadline reached. Paper submissions to the ${this.config()?.name ?? 'conference'} are no longer possible.`;
  }

  async generatePassword() {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const password = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
    this.form.controls.paper.patchValue({ password, password2: password });
    clearTimeout(this.passwordVisibilityTimer);
    this.passwordVisible.set(true);
    this.repeatPasswordVisible.set(true);
    this.passwordVisibilityTimer = setTimeout(() => this.hidePassword(), 60_000);

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access is unavailable in this browser.');
      }
      await navigator.clipboard.writeText(password);
      this.snack.open('Proposed password copied to clipboard', 'OK', { duration: 4000 });
    } catch (e) {
      this.snack.open(`Could not copy the generated password. Please copy it manually. ${errorText(e)}`,
        'OK', { duration: 6000 });
    }
  }

  private hidePassword() {
    clearTimeout(this.passwordVisibilityTimer);
    this.passwordVisible.set(false);
    this.repeatPasswordVisible.set(false);
  }

  dropPaper(event: DragEvent, input: HTMLInputElement) {
    event.preventDefault();
    const files = event.dataTransfer?.files;
    if (!files?.length) {
      this.snack.open('Please drop a paper file.', 'OK', { duration: 4000 });
      return;
    }
    input.files = files;
    this.file = files[0];
  }

  load(password: string) {
    this.api.access(password).subscribe({
      next: ({ paper, person }) => {
        this.hidePassword();
        this.password = password;
        this.paper.set(paper);
        this.editing.set(true);
        this.person.patchValue(person);
        this.form.get('paper')!.patchValue({ ...paper, password, password2: password });
        this.form.get('dataProtectionAccepted')!.setValue(true);
      },
      error: (e) => this.snack.open(errorText(e), 'OK', { duration: 5000 }),
    });
  }

  save() {
    const v = this.form.getRawValue();
    const { password2, ...paper } = v.paper as any;
    const body = { person: v.person, paper, dataProtectionAccepted: v.dataProtectionAccepted };
    if (!this.editing() && !this.file) { this.snack.open('Please select the paper file.', 'OK', { duration: 5000 }); return; }
    this.busy.set(true);
    const req = this.editing()
      ? this.api.updatePaper(this.paper()!.paperId, this.password, body, this.file)
      : this.api.submitPaper(body, this.file!);
    req.subscribe({
      next: (p) => { this.done.set(p); this.busy.set(false); },
      error: (e) => {
        this.busy.set(false);
        const message = errorText(e);
        if (message.startsWith('Submission Deadline reached.')) {
          this.submissionClosedMessage.set(message);
          return;
        }
        this.snack.open(message, 'OK', { duration: 6000 });
      },
    });
  }
}
