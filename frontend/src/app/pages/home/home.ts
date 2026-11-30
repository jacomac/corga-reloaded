import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Api, Config, errorText } from '../../api';

@Component({
  imports: [RouterLink, MatButtonModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  private api = inject(Api);
  c = signal<Config | null>(null);
  error = signal('');

  constructor() { this.load(); }

  load() {
    this.error.set('');
    this.api.config().subscribe({
      next: (c) => this.c.set(c),
      error: (e: unknown) => this.error.set(errorText(e)),
    });
  }
}
