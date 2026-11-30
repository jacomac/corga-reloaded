import { EntryDialog } from '../../shared/entry-dialog/entry-dialog';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { Api, Programme } from '../../api';
import { Confirmation } from '../../shared/confirmation/confirmation';

@Component({
  selector: 'corga-programme-view',
  imports: [MatTableModule, MatButtonModule, Confirmation],
  templateUrl: './programme-view.html',
  styleUrl: './programme-view.scss',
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
