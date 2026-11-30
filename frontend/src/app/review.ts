import { Component, OnInit, inject, input, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Api, PaperReview, ReviewerPaper, errorText } from './api';

/** Reviewers reach these pages through the link mailed to them: /review/:id?token=... */
@Component({
  imports: [RouterLink, MatTableModule, MatCardModule, MatButtonModule],
  template: `
    <mat-card>
      <mat-card-header><mat-card-title>Papers assigned to you</mat-card-title></mat-card-header>
      <mat-card-content>
        @if (error()) { <p class="err">{{ error() }}</p> }
        <table mat-table [dataSource]="papers()">
          <ng-container matColumnDef="title"><th mat-header-cell *matHeaderCellDef>Title</th>
            <td mat-cell *matCellDef="let p">{{ p.paper.title }}</td></ng-container>
          <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Review status</th>
            <td mat-cell *matCellDef="let p">{{ p.status }}</td></ng-container>
          <ng-container matColumnDef="action"><th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let p">
              <a mat-button [routerLink]="['/review', id, 'paper', p.paper.paperId]" [queryParams]="{ token }">
                {{ p.progressStatusId === 3 ? 'View' : 'Review' }}</a></td></ng-container>
          <tr mat-header-row *matHeaderRowDef="cols"></tr>
          <tr mat-row *matRowDef="let r; columns: cols"></tr>
        </table>
      </mat-card-content>
    </mat-card>`,
  styles: `table { width: 100%; } .err { color: var(--mat-sys-error); }`,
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

@Component({
  imports: [FormsModule, RouterLink, MatCardModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule,
    MatSelectModule],
  template: `
    @if (data(); as d) {
      <mat-card>
        <mat-card-header><mat-card-title>{{ d.paper.title }}</mat-card-title>
          <mat-card-subtitle>{{ d.paper.authors }}</mat-card-subtitle></mat-card-header>
        <mat-card-content>
          <h3>Abstract</h3>
          <p style="white-space: pre-wrap">{{ d.paper.paperAbstract }}</p>
          <p><a mat-stroked-button [href]="fileUrl" target="_blank">Download paper</a></p>
          <h3>Review</h3>
          @if (readOnly()) { <p><i>This review has been completed and can no longer be changed.</i></p> }
          @for (q of d.questions; track q.id) {
            <div class="q"><b>{{ q.question }}</b><br>
              @if (q.answers.length) {
                @for (a of q.answers; track a.id) {
                  <mat-checkbox [disabled]="readOnly()" [checked]="selected(q.id) === a.id"
                    (change)="select(q.id, a.id, $event.checked)">{{ a.answer }}</mat-checkbox><br>
                }
              } @else {
                <mat-form-field class="full"><textarea matInput rows="4" [disabled]="readOnly()"
                  [ngModel]="text(q.id)" (ngModelChange)="setText(q.id, $event)"></textarea></mat-form-field>
              }
            </div>
          }
          <mat-form-field class="full"><mat-label>Detailed comments to the author</mat-label>
            <textarea matInput rows="6" [disabled]="readOnly()" [(ngModel)]="d.form.detailedCommentsToTheAuthor"></textarea></mat-form-field>
          <mat-form-field class="full"><mat-label>Additional comments to the organisers</mat-label>
            <textarea matInput rows="4" [disabled]="readOnly()" [(ngModel)]="d.form.additionalCommentsToTheOrganisers"></textarea></mat-form-field>
          <mat-form-field><mat-label>Overall grade (1 = best ... 6)</mat-label>
            <mat-select [disabled]="readOnly()" [(ngModel)]="d.form.overallGrade">
              @for (g of [1, 2, 3, 4, 5, 6]; track g) { <mat-option [value]="g">{{ g }}</mat-option> }
            </mat-select></mat-form-field>
          <div class="actions">
            <a mat-button [routerLink]="['/review', id]" [queryParams]="{ token }">Back</a>
            @if (!readOnly()) {
              <button mat-flat-button [disabled]="!d.form.overallGrade" (click)="save()">Submit review</button>
            }
          </div>
        </mat-card-content>
      </mat-card>
    } @else if (error()) { <p>{{ error() }}</p> }`,
  styles: `.full { width: 100%; } .q { margin-bottom: 16px; } .actions { display: flex; gap: 8px; }`,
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
