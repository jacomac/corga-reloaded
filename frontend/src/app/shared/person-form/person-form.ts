import { Component, Input } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Country } from '../../api';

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
  selector: 'corga-person-form',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './person-form.html',
  styleUrl: './person-form.scss',
})
export class PersonForm {
  @Input({ required: true }) group!: FormGroup;
  @Input() countries: Country[] = [];
}
