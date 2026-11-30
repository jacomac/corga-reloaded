import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api, Config, Country, errorText } from './api';
import { PersonForm, personGroup } from './person-form';

@Component({
  imports: [ReactiveFormsModule, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, PersonForm],
  template: `
    <mat-card>
      <mat-card-header><mat-card-title>Registration</mat-card-title></mat-card-header>
      <mat-card-content>
        @if (done()) {
          <p>Thank you for your registration! A confirmation has been sent to your e-mail address.</p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="save()">
            <app-person-form [group]="person" [countries]="countries()" />
            <h3>Fee</h3>
            <p>Regular fee: {{ config()?.registrationFee }} &nbsp; Student fee: {{ config()?.registrationFeeStudent }}</p>
            <mat-checkbox formControlName="student">I am a student</mat-checkbox>
            <p><mat-form-field><mat-label>Payment method</mat-label>
              <mat-select formControlName="paymentMethod">
                @for (m of config()?.paymentMethods; track m) { <mat-option [value]="m">{{ m }}</mat-option> }
              </mat-select></mat-form-field></p>
            @if (config()?.registrationOptions?.length) {
              <h3>Options</h3>
              @for (o of config()!.registrationOptions; track o; let i = $index) {
                <mat-checkbox [checked]="chosen.has(i)" (change)="toggle(i, $event.checked)">{{ o }}</mat-checkbox><br>
              }
            }
            <p><mat-checkbox formControlName="dataProtectionAccepted">
              I agree that my data is stored and processed for organising this conference.</mat-checkbox></p>
            <button mat-flat-button type="submit" [disabled]="form.invalid || busy()">Register</button>
          </form>
        }
      </mat-card-content>
    </mat-card>`,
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
