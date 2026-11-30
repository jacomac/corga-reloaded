import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Auth } from '../../../api';

@Component({
  imports: [FormsModule, MatCardModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class AdminLoginPage {
  private auth = inject(Auth);
  private router = inject(Router);
  user = 'admin'; password = ''; failed = signal(false);
  async login() {
    const ok = await this.auth.login(this.user, this.password);
    this.failed.set(!ok);
    if (ok) this.router.navigate(['/admin/papers']);
  }
}
