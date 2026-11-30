import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { Api, EntryDetails, Programme } from './api';

@Component({
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ d.title }}</h2>
    <mat-dialog-content>
      <p><b>{{ d.presenter }}</b></p>
      <p style="white-space: pre-wrap">{{ d.abstractText }}</p>
    </mat-dialog-content>
    <mat-dialog-actions><button mat-button mat-dialog-close>Close</button></mat-dialog-actions>`,
})
export class EntryDialog { d = inject<EntryDetails>(MAT_DIALOG_DATA); }

@Component({
  selector: 'app-programme-view',
  imports: [MatTableModule, MatButtonModule, MatCardModule],
  template: `
    @if (programme(); as p) {
      <h2>{{ p.conferenceName }}</h2>
      <p>{{ p.conferenceTime }}, {{ p.place }}</p>
      @for (d of p.days; track d.day.dayId) {
        @if (d.day.heading || d.day.name) { <h3>{{ d.day.heading || d.day.name }}</h3> }
        <table mat-table [dataSource]="d.entries">
          <ng-container matColumnDef="time"><td mat-cell *matCellDef="let e">{{ e.from }} - {{ e.to }}</td></ng-container>
          <ng-container matColumnDef="presenter"><td mat-cell *matCellDef="let e">{{ e.presenter }}</td></ng-container>
          <ng-container matColumnDef="title"><td mat-cell *matCellDef="let e">
            @if (e.refId && (e.entryType === 'paper' || e.entryType === 'invited_speech')) {
              <a href="javascript:void(0)" (click)="open(e.id)">{{ e.title }}</a>
            } @else { {{ e.title }} }</td></ng-container>
          <tr mat-row *matRowDef="let r; columns: cols"></tr>
        </table>
      }
    } @else if (loaded()) {
      <mat-card><mat-card-content>The programme has not been published yet.</mat-card-content></mat-card>
    }`,
  styles: `table { width: 100%; }`,
})
export class ProgrammeView {
  private api = inject(Api);
  private dialog = inject(MatDialog);
  programme = signal<Programme | null>(null);
  loaded = signal(false);
  cols = ['time', 'presenter', 'title'];
  constructor() {
    this.api.programme().subscribe({
      next: (r) => { this.programme.set(r.status === 200 ? r.body : null); this.loaded.set(true); },
      error: () => this.loaded.set(true),
    });
  }
  open(id: number) { this.api.entryDetails(id).subscribe((d) => this.dialog.open(EntryDialog, { data: d, width: '600px' })); }
}
