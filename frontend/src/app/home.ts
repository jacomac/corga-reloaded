import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { Api, Config } from './api';

@Component({
  imports: [MatCardModule],
  template: `
    @if (c(); as c) {
      <mat-card>
        <mat-card-header><mat-card-title>{{ c.name }}</mat-card-title>
          <mat-card-subtitle>{{ c.organizingInstitution }}</mat-card-subtitle></mat-card-header>
        <mat-card-content>
          <p>{{ c.time }}, {{ c.place }}</p>
          <ul>
            <li>Paper submission deadline: {{ c.closingDate }}</li>
            <li>Notification of acceptance: {{ c.notificationOfAcceptance }}</li>
            <li>Registration fee: {{ c.registrationFee }} (students: {{ c.registrationFeeStudent }})</li>
          </ul>
        </mat-card-content>
      </mat-card>
    }`,
})
export class HomePage {
  c = signal<Config | null>(null);
  constructor() { inject(Api).config().subscribe((c) => this.c.set(c)); }
}
