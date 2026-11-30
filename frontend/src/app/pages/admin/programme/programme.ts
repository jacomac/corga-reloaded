import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Api, PotentialEntry, Programme, ProgrammeEntry, errorText } from '../../../api';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { LiveUpdates } from '../../../live-updates';

const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = (min: number) => `${Math.floor(min / 60) % 24}:${String(min % 60).padStart(2, '0')}`;

@Component({
  imports: [FormsModule, MatCardModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule,   MatTableModule],
  templateUrl: './programme.html',
  styleUrl: './programme.scss',
})
export class AdminProgrammePage implements OnInit {
  private api = inject(Api);
  private snack = inject(MatSnackBar);
  private updates = inject(LiveUpdates);
  private destroyRef = inject(DestroyRef);
  prog = signal<Programme | null>(null);
  published = signal<boolean | null>(null);
  potential = signal<PotentialEntry[]>([]);
  selected: PotentialEntry | null = null;
  from = localStorage.getItem('corga-prog-from') ?? '9:00';
  duration = localStorage.getItem('corga-prog-duration') ?? '0:30';
  cols = ['from', 'to', 'presenter', 'title', 'del'];

  ngOnInit() {
    this.reload();
    this.updates.watch('programme').pipe(
      switchMap(() => this.api.publicationState().pipe(
        catchError((e) => { this.fail(e); return EMPTY; }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((state) => this.published.set(state.published));
  }

  private reload() {
    this.api.progPreview().subscribe({ next: (p) => this.setProg(p), error: this.fail });
    this.api.potential().subscribe({ next: (p) => this.potential.set(p), error: this.fail });
  }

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
    this.api.updateEntry(e.id, body).subscribe({ next: (p) => this.setProg(p), error: (x) => { this.fail(x); this.reload(); } });
  }

  remove(e: ProgrammeEntry) { this.api.deleteEntry(e.id).subscribe({ next: (p) => this.setProg(p), error: this.fail }); }

  heading(dayId: number, name: string, heading: string) {
    this.api.setHeading(dayId, name, heading).subscribe({ next: () => this.reload(), error: this.fail });
  }

  publish() {
    this.api.publish().subscribe({
      next: (p) => {
        this.setProg(p);
        this.published.set(p.published);
        this.updates.refresh('programme');
        this.snack.open('Programme published', 'OK', { duration: 3000 });
      },
      error: this.fail,
    });
  }

  unpublish() {
    this.api.unpublish().subscribe({
      next: () => {
        this.published.set(false);
        this.updates.refresh('programme');
        this.snack.open('Programme unpublished', 'OK', { duration: 3000 });
      },
      error: this.fail,
    });
  }
}
