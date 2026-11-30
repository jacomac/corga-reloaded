import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api, Config, Country, errorText } from '../../api';
import { PersonForm, personGroup } from '../../shared/person-form/person-form';
import { Confirmation } from '../../shared/confirmation/confirmation';

@Component({
  imports: [ReactiveFormsModule, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, PersonForm, Confirmation],
  templateUrl: './registration.html',
  styleUrl: './registration.scss',
})
export class RegistrationPage implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(Api);
  private snack = inject(MatSnackBar);
  countries = signal<Country[]>([]);
  config = signal<Config | null>(null);
  done = signal(false);
  busy = signal(false);
  chosen = new Set<number>();
  person = personGroup(this.fb);
  form = this.fb.group({
    person: this.person,
    paymentMethod: ['', Validators.required],
    student: [false],
    dataProtectionAccepted: [false, Validators.requiredTrue],
  });

  ngOnInit() {
    this.api.countries().subscribe((c) => this.countries.set(c));
    this.api.config().subscribe((c) => this.config.set(c));
  }

  toggle(i: number, on: boolean) { on ? this.chosen.add(i) : this.chosen.delete(i); }

  save() {
    const options = (this.config()?.registrationOptions ?? []).map((name, i) => ({
      optionNumber: i + 1, optionName: name, optionValue: this.chosen.has(i) ? 'yes' : 'no',
    }));
    this.busy.set(true);
    this.api.register({ ...this.form.getRawValue(), options }).subscribe({
      next: () => { this.done.set(true); this.busy.set(false); },
      error: (e) => { this.busy.set(false); this.snack.open(errorText(e), 'OK', { duration: 6000 }); },
    });
  }
}
