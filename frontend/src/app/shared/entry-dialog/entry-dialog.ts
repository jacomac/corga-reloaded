import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { EntryDetails } from '../../api';

@Component({
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './entry-dialog.html',
  styleUrl: './entry-dialog.scss',
})
export class EntryDialog { d = inject<EntryDetails>(MAT_DIALOG_DATA); }
