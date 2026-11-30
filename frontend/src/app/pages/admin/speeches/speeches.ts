import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Api, InvitedSpeech, errorText } from '../../../api';

@Component({
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatTableModule],
  templateUrl: './speeches.html',
  styleUrl: './speeches.scss',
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
