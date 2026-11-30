import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api, Config, errorText } from '../api';
import { SiteHeader } from '../shared/site-header/site-header';
import { SiteFooter } from '../shared/site-footer/site-footer';

@Component({
  imports: [RouterOutlet, SiteHeader, SiteFooter],
  selector: 'corga-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected conference = signal<Config | null>(null);

  constructor() {
    const snack = inject(MatSnackBar);
    inject(Api).config().subscribe({
      next: (c) => this.conference.set(c),
      error: (e: unknown) => snack.open(errorText(e), 'OK', { duration: 6000 }),
    });
  }
}
