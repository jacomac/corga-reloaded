import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api, Country, Config, Paper, errorText } from './api';
import { PersonForm, personGroup } from './person-form';

@Component({
  imports: [ReactiveFormsModule, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, PersonForm],
  template: `
    <mat-card>
      <mat-card-header><mat-card-title>{{ editing() ? 'Update your paper' : 'Submit a paper' }}</mat-card-title></mat-card-header>
      <mat-card-content>
        @if (!editing() && !done()) {
          <p>Already submitted? Enter your password to modify your submission:</p>
          <div class="row">
            <mat-form-field><mat-label>Paper password</mat-label>
              <input matInput type="password" #pw (keyup.enter)="load(pw.value)"></mat-form-field>
            <button mat-stroked-button type="button" (click)="load(pw.value)">Load submission</button>
          </div>
          <hr>
        }
        @if (done()) {
          <p>Thank you! Your paper "{{ done()!.title }}" has been {{ editing() ? 'updated' : 'submitted' }}.
            A confirmation has been sent to your e-mail address.</p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="save()">
            <h3>Contact person</h3>
            <app-person-form [group]="person" [countries]="countries()" />
            <h3>Paper</h3>
            <div formGroupName="paper">
              <mat-form-field class="full"><mat-label>Authors</mat-label><input matInput formControlName="authors"></mat-form-field>
              <mat-form-field class="full"><mat-label>Title</mat-label><input matInput formControlName="title"></mat-form-field>
              <mat-form-field class="full"><mat-label>Acronym (optional)</mat-label><input matInput formControlName="acronym"></mat-form-field>
              <mat-form-field class="full"><mat-label>Abstract</mat-label>
                <textarea matInput rows="8" formControlName="paperAbstract"></textarea></mat-form-field>
              <mat-form-field><mat-label>Password (8 characters)</mat-label>
                <input matInput type="password" maxlength="8" formControlName="password" [readonly]="editing()">
                <mat-hint>Needed to modify your submission later</mat-hint></mat-form-field>
              @if (!editing()) {
                <mat-form-field><mat-label>Repeat password</mat-label>
                  <input matInput type="password" maxlength="8" formControlName="password2"></mat-form-field>
              }
            </div>
            <p>
              <input type="file" #f (change)="file = f.files?.[0] ?? null">
              <br><small>Allowed: {{ config()?.allowedFileExtensions?.join(', ') }} (max. 10 MB)
                @if (editing()) { - leave empty to keep the current file ({{ paper()?.paperFile }}) }</small>
            </p>
            <mat-checkbox formControlName="dataProtectionAccepted">
              I agree that my data is stored and processed for organising this conference.</mat-checkbox>
            <p><button mat-flat-button type="submit" [disabled]="form.invalid || busy()">
              {{ editing() ? 'Update' : 'Submit' }}</button></p>
          </form>
        }
      </mat-card-content>
    </mat-card>`,
  styles: `.full { width: 100%; } .row { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }`,
})
export class SubmitPaperPage implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(Api);
  private snack = inject(MatSnackBar);
  countries = signal<Country[]>([]);
  config = signal<Config | null>(null);
  editing = signal(false);
  paper = signal<Paper | null>(null);
  done = signal<Paper | null>(null);
  busy = signal(false);
  file: File | null = null;
  private password = '';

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

  load(password: string) {
    this.api.access(password).subscribe({
      next: ({ paper, person }) => {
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
      error: (e) => { this.busy.set(false); this.snack.open(errorText(e), 'OK', { duration: 6000 }); },
    });
  }
}
