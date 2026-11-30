import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { Api, ReviewerPaper, errorText } from '../../api';

/** Reviewers reach these pages through the link mailed to them: /review/:id?token=... */
@Component({
  imports: [RouterLink, MatTableModule, MatCardModule, MatButtonModule],
  templateUrl: './review-list.html',
  styleUrl: './review-list.scss',
})
export class ReviewListPage implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  id = Number(this.route.snapshot.paramMap.get('id'));
  token = this.route.snapshot.queryParamMap.get('token') ?? '';
  papers = signal<ReviewerPaper[]>([]);
  error = signal('');
  cols = ['title', 'status', 'action'];
  ngOnInit() {
    this.api.reviewPapers(this.id, this.token).subscribe({
      next: (p) => this.papers.set(p), error: (e) => this.error.set(errorText(e)),
    });
  }
}
