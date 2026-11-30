import { EntryDialog } from '../../shared/entry-dialog/entry-dialog';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { EMPTY, catchError, switchMap } from 'rxjs';
import { Api, Programme, errorText } from '../../api';
import { LiveUpdates } from '../../live-updates';
import { InfoBox } from '../../shared/info-box/info-box';

@Component({
  selector: 'corga-programme-view',
  imports: [MatTableModule, MatButtonModule, InfoBox],
  templateUrl: './programme-view.html',
  styleUrl: './programme-view.scss',
})
export class ProgrammeView {
  private api = inject(Api);
  private dialog = inject(MatDialog);
  protected updates = inject(LiveUpdates);
  programme = signal<Programme | null>(null);
  loaded = signal(false);
  error = signal('');
  cols = ['time', 'presenter', 'title'];
  constructor() {
    this.updates.watch('programme').pipe(
      switchMap(() => this.api.programme().pipe(
        catchError((e) => {
          this.error.set(errorText(e));
          this.loaded.set(true);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(),
    ).subscribe((r) => {
      this.programme.set(r.status === 200 ? r.body : null);
      this.error.set('');
      this.loaded.set(true);
    });
  }
  open(id: number) { this.api.entryDetails(id).subscribe((d) => this.dialog.open(EntryDialog, { data: d, width: '600px' })); }
}
