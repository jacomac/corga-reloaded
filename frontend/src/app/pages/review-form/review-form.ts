import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api, PaperReview, errorText } from '../../api';

@Component({
  imports: [FormsModule, RouterLink, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule,
    MatSelectModule],
  templateUrl: './review-form.html',
  styleUrl: './review-form.scss',
})
export class ReviewFormPage implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private snack = inject(MatSnackBar);
  id = Number(this.route.snapshot.paramMap.get('id'));
  paperId = Number(this.route.snapshot.paramMap.get('paperId'));
  token = this.route.snapshot.queryParamMap.get('token') ?? '';
  fileUrl = `/api/review/${this.id}/papers/${this.paperId}/file?token=${encodeURIComponent(this.token)}`;
  data = signal<PaperReview | null>(null);
  error = signal('');

  readOnly() { return this.data()?.form.progressStatusId === 3; }

  ngOnInit() {
    this.api.reviewForm(this.id, this.paperId, this.token).subscribe({
      next: (d) => this.data.set(d), error: (e) => this.error.set(errorText(e)),
    });
  }

  selected(q: number) { return this.data()!.form.answers.find((a) => a.questionId === q)?.answerId ?? null; }
  text(q: number) { return this.data()!.form.answers.find((a) => a.questionId === q)?.text ?? ''; }

  select(q: number, answerId: number, on: boolean) {
    const answers = this.data()!.form.answers.filter((a) => a.questionId !== q);
    if (on) answers.push({ questionId: q, answerId, text: null });
    this.data()!.form.answers = answers;
  }

  setText(q: number, text: string) {
    const answers = this.data()!.form.answers.filter((a) => a.questionId !== q);
    answers.push({ questionId: q, answerId: null, text });
    this.data()!.form.answers = answers;
  }

  save() {
    const f = this.data()!.form;
    if (!f.overallGrade) { this.snack.open('Please select an overall grade.', 'OK', { duration: 4000 }); return; }
    this.api.saveReview(this.id, this.paperId, this.token, {
      detailedCommentsToTheAuthor: f.detailedCommentsToTheAuthor, additionalCommentsToTheOrganisers: f.additionalCommentsToTheOrganisers,
      overallGrade: f.overallGrade,       answers: f.answers,
    }).subscribe({
            next: (form) => { this.data.update((d) => d && { ...d, form }); this.snack.open('Review submitted', 'OK', { duration: 3000 }); },
      error: (e) => this.snack.open(errorText(e), 'OK', { duration: 6000 }),
    });
  }
}
