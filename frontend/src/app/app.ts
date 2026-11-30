import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Auth } from './api';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected auth = inject(Auth);
  private router = inject(Router);
  protected readonly publicLinks = [
    { path: '/', label: 'Home' }, { path: '/submit', label: 'Submit paper' },
    { path: '/register', label: 'Registration' }, { path: '/programme', label: 'Programme' },
  ];
  protected readonly adminLinks = [
    { path: '/admin/papers', label: 'Papers' }, { path: '/admin/reviewers', label: 'Reviewers' },
    { path: '/admin/ranking', label: 'Ranking' }, { path: '/admin/participants', label: 'Participants' },
    { path: '/admin/programme', label: 'Programme' }, { path: '/admin/speeches', label: 'Speeches' },
    { path: '/admin/views', label: 'Views' },
  ];

  protected logout() { this.auth.logout(); this.router.navigate(['/']); }
}
