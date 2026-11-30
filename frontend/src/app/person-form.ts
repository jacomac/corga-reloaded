import { Component, Input } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Country } from './api';

export function personGroup(fb: FormBuilder): FormGroup {
  return fb.group({
    personTitle: [''],
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    organization: ['', Validators.required],
    department: [''],
    streetPO: ['', Validators.required],
    zipCode: ['', Validators.required],
    city: ['', Validators.required],
    countryId: [0, Validators.min(1)],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    fax: [''],
    gender: ['', Validators.required],
  });
}

@Component({
  selector: 'app-person-form',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <div [formGroup]="group" class="grid">
      <mat-form-field><mat-label>Title</mat-label><input matInput formControlName="personTitle"></mat-form-field>
      <mat-form-field><mat-label>Gender</mat-label>
        <mat-select formControlName="gender"><mat-option value="female">female</mat-option>
          <mat-option value="male">male</mat-option><mat-option value="diverse">diverse</mat-option></mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>First name</mat-label><input matInput formControlName="firstName"></mat-form-field>
      <mat-form-field><mat-label>Last name</mat-label><input matInput formControlName="lastName"></mat-form-field>
      <mat-form-field><mat-label>Organization</mat-label><input matInput formControlName="organization"></mat-form-field>
      <mat-form-field><mat-label>Department</mat-label><input matInput formControlName="department"></mat-form-field>
      <mat-form-field><mat-label>Street / PO box</mat-label><input matInput formControlName="streetPO"></mat-form-field>
      <mat-form-field><mat-label>ZIP code</mat-label><input matInput formControlName="zipCode"></mat-form-field>
      <mat-form-field><mat-label>City</mat-label><input matInput formControlName="city"></mat-form-field>
      <mat-form-field><mat-label>Country</mat-label>
        <mat-select formControlName="countryId">
          @for (c of countries; track c.id) { <mat-option [value]="c.id">{{ c.country }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>E-mail</mat-label><input matInput type="email" formControlName="email"></mat-form-field>
      <mat-form-field><mat-label>Phone</mat-label><input matInput formControlName="phone"></mat-form-field>
      <mat-form-field><mat-label>Fax</mat-label><input matInput formControlName="fax"></mat-form-field>
    </div>`,
  styles: `.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); column-gap: 16px; }`,
})
export class PersonForm {
  @Input({ required: true }) group!: FormGroup;
  @Input() countries: Country[] = [];
}
