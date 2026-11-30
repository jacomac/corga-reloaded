import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Api, InvitedSpeech, PotentialEntry, Programme, ProgrammeEntry, errorText } from './api';

const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = (min: number) => `${Math.floor(min / 60) % 24}:${String(min % 60).padStart(2, '0')}`;

@Component({
  imports: [FormsModule, MatCardModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule,   MatTableModule],
  template: `
    <h2>Programme publisher</h2>
    <p>Build the programme here and publish it; visitors see the published version on the Programme page.
      Status: <b>{{ prog()?.published ? 'published' : 'not published' }}</b>
      <button mat-flat-button (click)="publish()">Publish</button>
      <button mat-button [disabled]="!prog()?.published" (click)="unpublish()">Unpublish</button></p>

    <mat-card>
      <mat-card-header><mat-card-title>Add entry</mat-card-title></mat-card-header>
      <mat-card-content class="add">
        <mat-form-field class="wide"><mat-label>Paper / invited speech / break</mat-label>
          <mat-select [(ngModel)]="selected">
            @for (p of potential(); track p.type + p.id) {
              <mat-option [value]="p">[{{ label(p.type) }}] {{ p.title }}{{ p.presenter ? ' - ' + p.presenter : '' }}</mat-option> }
          </mat-select></mat-form-field>
        <mat-form-field><mat-label>From (h:mm)</mat-label><input matInput [(ngModel)]="from" (ngModelChange)="saveDefaults()"></mat-form-field>
        <mat-form-field><mat-label>Duration (h:mm)</mat-label><input matInput [(ngModel)]="duration" (ngModelChange)="saveDefaults()"></mat-form-field>
        <button mat-flat-button [disabled]="!selected" (click)="add()">Add</button>
      </mat-card-content>
    </mat-card>

    @for (d of prog()?.days; track d.day.dayId) {
      <h3>Day: <input class="inline" [ngModel]="d.day.heading" (change)="heading(d.day.dayId, d.day.name, $any($event.target).value)"
        placeholder="heading"></h3>
      <table mat-table [dataSource]="d.entries">
        <ng-container matColumnDef="from"><th mat-header-cell *matHeaderCellDef>From</th>
          <td mat-cell *matCellDef="let e"><input class="time" [value]="e.from" (change)="update(e, { from: $any($event.target).value })"></td></ng-container>
        <ng-container matColumnDef="to"><th mat-header-cell *matHeaderCellDef>To</th>
          <td mat-cell *matCellDef="let e"><input class="time" [value]="e.to" (change)="update(e, { to: $any($event.target).value })"></td></ng-container>
        <ng-container matColumnDef="presenter"><th mat-header-cell *matHeaderCellDef>Presenter</th>
          <td mat-cell *matCellDef="let e"><input class="inline" [value]="e.presenter" (change)="update(e, { presenter: $any($event.target).value })"></td></ng-container>
        <ng-container matColumnDef="title"><th mat-header-cell *matHeaderCellDef>Title</th>
          <td mat-cell *matCellDef="let e"><input class="inline" [value]="e.title" (change)="update(e, { title: $any($event.target).value })"></td></ng-container>
        <ng-container matColumnDef="del"><th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let e"><button mat-button (click)="remove(e)">Delete</button></td></ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let r; columns: cols"></tr>
      </table>
    }
  `,
  styles: `
    .add { display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; margin-top: 12px; } .wide { flex: 1 1 360px; }
    table { width: 100%; } .time { width: 70px; } .inline { width: 100%; box-sizing: border-box; font: inherit; padding: 4px; }`,
})
export class AdminProgrammePage implements OnInit {
  private api = inject(Api);
  private snack = inject(MatSnackBar);
  prog = signal<Programme | null>(null);
  potential = signal<PotentialEntry[]>([]);
  selected: PotentialEntry | null = null;
  from = localStorage.getItem('corga-prog-from') ?? '9:00';
  duration = localStorage.getItem('corga-prog-duration') ?? '0:30';
  cols = ['from', 'to', 'presenter', 'title', 'del'];

  ngOnInit() { this.api.progPreview().subscribe((p) => this.setProg(p)); this.api.potential().subscribe((p) => this.potential.set(p)); }

  label(type: string) { return type === 'invited_speech' ? 'speech' : type; }
  saveDefaults() { localStorage.setItem('corga-prog-from', this.from); localStorage.setItem('corga-prog-duration', this.duration); }

  private setProg(p: Programme) {
    this.prog.set(p);
    const last = p.days.flatMap((d) => d.entries).at(-1);
    if (last) this.from = last.to;
  }

  private fail = (e: unknown) => this.snack.open(errorText(e), 'OK', { duration: 6000 });

  add() {
    if (!this.selected) return;
    let start = NaN, len = NaN;
    try { start = toMinutes(this.from); len = toMinutes(this.duration); } catch { /* handled below */ }
    if (isNaN(start) || isNaN(len)) { this.fail({ message: 'Times must have the format h:mm' }); return; }
    const s = this.selected;
    this.api.addEntry({ type: s.type, refId: s.id, from: fmt(start), to: fmt(start + len) }).subscribe({
      next: (p) => { this.setProg(p); this.selected = null; }, error: this.fail,
    });
  }

  update(e: ProgrammeEntry, change: Partial<ProgrammeEntry>) {
    const body = { from: e.from, to: e.to, presenter: e.presenter, title: e.title, ...change };
    this.api.updateEntry(e.id, body).subscribe({ next: (p) => this.setProg(p), error: (x) => { this.fail(x); this.ngOnInit(); } });
  }

  remove(e: ProgrammeEntry) { this.api.deleteEntry(e.id).subscribe({ next: (p) => this.setProg(p), error: this.fail }); }

  heading(dayId: number, name: string, heading: string) {
    this.api.setHeading(dayId, name, heading).subscribe({ next: () => this.ngOnInit(), error: this.fail });
  }

  publish() {
    this.api.publish().subscribe({ next: (p) => { this.setProg(p); this.snack.open('Programme published', 'OK', { duration: 3000 }); }, error: this.fail });
  }

  unpublish() {
    this.api.unpublish().subscribe({ next: () => { this.ngOnInit(); this.snack.open('Programme unpublished', 'OK', { duration: 3000 }); }, error: this.fail });
  }
}

@Component({
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatTableModule],
  template: `
    <h2>Invited speeches</h2>
    <table mat-table [dataSource]="rows()">
      <ng-container matColumnDef="title"><th mat-header-cell *matHeaderCellDef>Title</th>
        <td mat-cell *matCellDef="let r">{{ r.title }}</td></ng-container>
      <ng-container matColumnDef="speakers"><th mat-header-cell *matHeaderCellDef>Speakers</th>
        <td mat-cell *matCellDef="let r">{{ r.speakers }}</td></ng-container>
      <ng-container matColumnDef="contact"><th mat-header-cell *matHeaderCellDef>Contact</th>
        <td mat-cell *matCellDef="let r">{{ r.contactEmail }}</td></ng-container>
      <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let r"><button mat-button (click)="edit(r)">Edit</button>
          <button mat-button (click)="remove(r)">Delete</button></td></ng-container>
      <tr mat-header-row *matHeaderRowDef="cols"></tr>
      <tr mat-row *matRowDef="let r; columns: cols"></tr>
    </table>
    <h3>{{ id ? 'Edit speech' : 'New speech' }}</h3>
    <mat-form-field class="full"><mat-label>Title</mat-label><input matInput [(ngModel)]="form.title"></mat-form-field>
    <mat-form-field class="full"><mat-label>Speakers (max. 50 characters)</mat-label>
      <input matInput maxlength="50" [(ngModel)]="form.speakers"></mat-form-field>
    <mat-form-field class="full"><mat-label>Abstract</mat-label>
      <textarea matInput rows="5" [(ngModel)]="form.speechAbstract"></textarea></mat-form-field>
    <mat-form-field class="full"><mat-label>Contact e-mail (optional)</mat-label>
      <input matInput [(ngModel)]="form.contactEmail"></mat-form-field>
    <button mat-flat-button [disabled]="!form.title" (click)="save()">Save</button>
    @if (id) { <button mat-button (click)="reset()">Cancel</button> }`,
  styles: `table { width: 100%; } .full { width: 100%; }`,
})
export class AdminSpeechesPage implements OnInit {
  private api = inject(Api);
  private snack = inject(MatSnackBar);
  rows = signal<InvitedSpeech[]>([]);
  cols = ['title', 'speakers', 'contact', 'actions'];
  id: number | null = null;
  form = { title: '', speakers: '', speechAbstract: '', contactEmail: '' };
  ngOnInit() { this.api.speeches().subscribe((r) => this.rows.set(r)); }
  reset() { this.id = null; this.form = { title: '', speakers: '', speechAbstract: '', contactEmail: '' }; }
  edit(r: InvitedSpeech) {
    this.id = r.speechId;
    this.form = { title: r.title, speakers: r.speakers ?? '', speechAbstract: r.speechAbstract ?? '', contactEmail: r.contactEmail ?? '' };
  }
  save() {
    this.api.saveSpeech(this.id, this.form).subscribe({
      next: (r) => { this.rows.set(r); this.reset(); },
      error: (e) => this.snack.open(errorText(e), 'OK', { duration: 5000 }),
    });
  }
  remove(r: InvitedSpeech) {
    if (confirm(`Delete "${r.title}"?`)) this.api.deleteSpeech(r.speechId).subscribe({
      next: (x) => this.rows.set(x), error: (e) => this.snack.open(errorText(e), 'OK', { duration: 5000 }),
    });
  }
}
