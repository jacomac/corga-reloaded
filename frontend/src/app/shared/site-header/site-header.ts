import { Component, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Auth, Config } from '../../api';

@Component({
  selector: 'corga-site-header',
  imports: [RouterLink, RouterLinkActive, MatButtonModule],
  templateUrl: './header.html',
  styleUrl: './site-header.scss',
})
export class SiteHeader {
  readonly conference = input<Config | null>(null);
  protected auth = inject(Auth);
  private router = inject(Router);
  protected readonly publicLinks = [
    { path: '/', label: 'Home' }, { path: '/submit', label: 'Submit paper' },
    { path: '/programme', label: 'Programme' }, { path: '/register', label: 'Registration' },
  ];
  protected readonly adminLinks = [
    { path: '/admin/papers', label: 'Papers' }, { path: '/admin/reviewers', label: 'Reviewers' },
    { path: '/admin/ranking', label: 'Ranking' }, { path: '/admin/participants', label: 'Participants' },
    { path: '/admin/programme', label: 'Programme' }, { path: '/admin/speeches', label: 'Speeches' },
    { path: '/admin/views', label: 'Views' },
  ];

  protected logout() { this.auth.logout(); this.router.navigate(['/']); }
}
