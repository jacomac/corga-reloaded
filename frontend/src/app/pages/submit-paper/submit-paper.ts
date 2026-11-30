import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api, Country, Config, Paper, errorText } from '../../api';
import { PersonForm, personGroup } from '../../shared/person-form/person-form';
import { Confirmation } from '../../shared/confirmation/confirmation';

@Component({
  imports: [ReactiveFormsModule, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, PersonForm, Confirmation],
  templateUrl: './submit-paper.html',
  styleUrl: './submit-paper.scss',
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
