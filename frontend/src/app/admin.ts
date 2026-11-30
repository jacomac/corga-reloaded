import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Observable } from 'rxjs';
import {
  Api, Auth, Country, PaperOverview, Participant, RankingRow, Reviewer, TableResult, errorText,
} from './api';
import { PersonForm, personGroup } from './person-form';

class AdminBase {
  protected api = inject(Api);
  protected snack = inject(MatSnackBar);
  protected msg(t: string) { this.snack.open(t, 'OK', { duration: 4000 }); }
  protected run(o: Observable<unknown>, then: () => void, ok = 'Done') {
    o.subscribe({ next: () => { this.msg(ok); then(); }, error: (e) => this.msg(errorText(e)) });
  }
}

@Component({
  imports: [FormsModule, MatCardModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <mat-card class="narrow">
      <mat-card-header><mat-card-title>Administration login</mat-card-title></mat-card-header>
      <mat-card-content>
        <mat-form-field class="full"><mat-label>User</mat-label><input matInput [(ngModel)]="user"></mat-form-field>
        <mat-form-field class="full"><mat-label>Password</mat-label>
          <input matInput type="password" [(ngModel)]="password" (keyup.enter)="login()"></mat-form-field>
        @if (failed()) { <p class="err">Login failed.</p> }
        <button mat-flat-button (click)="login()">Log in</button>
      </mat-card-content>
    </mat-card>`,
  styles: `.narrow { max-width: 400px; margin: 24px auto; } .full { width: 100%; } .err { color: var(--mat-sys-error); }`,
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

@Component({
  imports: [MatTableModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormsModule, MatSelectModule],
  template: `
    <h2>Papers</h2>
    <table mat-table [dataSource]="rows()">
      <ng-container matColumnDef="paper"><th mat-header-cell *matHeaderCellDef>Paper</th>
        <td mat-cell *matCellDef="let r"><b>{{ r.paper.title }}</b><br>{{ r.paper.authors }}<br>
          <small>Submitted by {{ r.submitterName }} ({{ r.submitterEmail }}), {{ r.paper.submissionTime }}</small></td></ng-container>
      <ng-container matColumnDef="reviews"><th mat-header-cell *matHeaderCellDef>Reviewers</th>
        <td mat-cell *matCellDef="let r">
          @for (v of r.reviews; track v.reviewId) {
            <div>{{ v.reviewerName }} - {{ v.status }}{{ v.overallGrade ? ' (grade ' + v.overallGrade + ')' : '' }}
              <button mat-button (click)="unassign(v.reviewerId, r.paper.paperId)">remove</button></div>
          }
          <mat-form-field subscriptSizing="dynamic"><mat-label>Assign reviewer</mat-label>
            <mat-select (selectionChange)="assign($event.value, r.paper.paperId)">
              @for (rv of reviewers(); track rv.personId) {
                <mat-option [value]="rv.personId">{{ rv.firstName }} {{ rv.lastName }}</mat-option> }
            </mat-select></mat-form-field></td></ng-container>
      <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let r">
          <button mat-button (click)="api.download('/api/admin/papers/' + r.paper.paperId + '/file', r.paper.paperFile)">Download</button>
          <button mat-button (click)="accept(r, true)">Accept</button>
          <button mat-button (click)="accept(r, false)">Reject</button>
          <button mat-button (click)="remove(r)">Delete</button></td></ng-container>
      <tr mat-header-row *matHeaderRowDef="cols"></tr>
      <tr mat-row *matRowDef="let r; columns: cols"></tr>
    </table>`,
  styles: `table { width: 100%; }`,
})
export class AdminPapersPage extends AdminBase implements OnInit {
  rows = signal<PaperOverview[]>([]);
  reviewers = signal<Reviewer[]>([]);
  cols = ['paper', 'reviews', 'actions'];
  ngOnInit() { this.reload(); this.api.reviewers().subscribe((r) => this.reviewers.set(r)); }
  reload() { this.api.adminPapers().subscribe((r) => this.rows.set(r)); }
  assign(rid: number, pid: number) { this.run(this.api.assign(rid, pid), () => this.reload(), 'Reviewer assigned'); }
  unassign(rid: number, pid: number) { this.run(this.api.unassign(rid, pid), () => this.reload(), 'Assignment removed'); }
  remove(r: PaperOverview) {
    if (confirm(`Delete paper "${r.paper.title}" including its reviews?`)) this.run(this.api.deletePaper(r.paper.paperId), () => this.reload());
  }
  accept(r: PaperOverview, accepted: boolean) {
    const message = prompt(`Optional message to the submitter (paper will be ${accepted ? 'accepted' : 'rejected'}):`, '');
    if (message !== null) this.run(this.api.notifyAcceptance(r.paper.paperId, accepted, message), () => {}, 'Submitter notified');
  }
}

@Component({
  imports: [ReactiveFormsModule, MatTableModule, MatButtonModule, MatCheckboxModule, MatExpansionModule, PersonForm],
  template: `
    <h2>Reviewers</h2>
    <table mat-table [dataSource]="rows()">
      <ng-container matColumnDef="sel"><th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let r"><mat-checkbox (change)="toggle(r.personId, $event.checked)"></mat-checkbox></td></ng-container>
      <ng-container matColumnDef="name"><th mat-header-cell *matHeaderCellDef>Name</th>
        <td mat-cell *matCellDef="let r">{{ r.firstName }} {{ r.lastName }}<br><small>{{ r.organization }}</small></td></ng-container>
      <ng-container matColumnDef="email"><th mat-header-cell *matHeaderCellDef>E-mail</th>
        <td mat-cell *matCellDef="let r">{{ r.email }}</td></ng-container>
      <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th>
        <td mat-cell *matCellDef="let r">{{ r.status }}</td></ng-container>
      <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let r">
          <button mat-button (click)="link(r.personId)">Show link</button>
          <button mat-button (click)="remove(r)">Delete</button></td></ng-container>
      <tr mat-header-row *matHeaderRowDef="cols"></tr>
      <tr mat-row *matRowDef="let r; columns: cols"></tr>
    </table>
    <p><button mat-flat-button [disabled]="!selected.size" (click)="notify()">Notify selected reviewers by e-mail</button></p>
    @if (linkText()) { <p>Review link: <code>{{ linkText() }}</code></p> }
    <mat-expansion-panel>
      <mat-expansion-panel-header>Add reviewer</mat-expansion-panel-header>
      <form [formGroup]="person" (ngSubmit)="create()">
        <app-person-form [group]="person" [countries]="countries()" />
        <button mat-flat-button type="submit" [disabled]="person.invalid">Add reviewer</button>
      </form>
    </mat-expansion-panel>`,
  styles: `table { width: 100%; }`,
})
export class AdminReviewersPage extends AdminBase implements OnInit {
  private fb = inject(FormBuilder);
  rows = signal<Reviewer[]>([]);
  countries = signal<Country[]>([]);
  linkText = signal('');
  selected = new Set<number>();
  person = personGroup(this.fb);
  cols = ['sel', 'name', 'email', 'status', 'actions'];
  ngOnInit() { this.reload(); this.api.countries().subscribe((c) => this.countries.set(c)); }
  reload() { this.api.reviewers().subscribe((r) => this.rows.set(r)); }
  toggle(id: number, on: boolean) { on ? this.selected.add(id) : this.selected.delete(id); }
  link(id: number) { this.api.reviewerLink(id).subscribe((l) => this.linkText.set(l.link)); }
  notify() { this.run(this.api.notifyReviewers([...this.selected]), () => this.reload(), 'Reviewers notified'); }
  remove(r: Reviewer) {
    if (confirm(`Delete reviewer ${r.firstName} ${r.lastName}?`)) this.run(this.api.deleteReviewer(r.personId), () => this.reload());
  }
  create() { this.run(this.api.createReviewer(this.person.getRawValue()), () => { this.person.reset({ countryId: 0 }); this.reload(); }, 'Reviewer added'); }
}

@Component({
  imports: [ReactiveFormsModule, MatTableModule, MatButtonModule, MatCheckboxModule, MatExpansionModule, PersonForm],
  template: `
    <h2>Participants</h2>
    <p><button mat-stroked-button (click)="badges()">Badges (selected, or all)</button></p>
    <table mat-table [dataSource]="rows()">
      <ng-container matColumnDef="sel"><th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let r"><mat-checkbox (change)="toggle(r.person.personId, $event.checked)"></mat-checkbox></td></ng-container>
      <ng-container matColumnDef="name"><th mat-header-cell *matHeaderCellDef>Name</th>
        <td mat-cell *matCellDef="let r">{{ r.person.firstName }} {{ r.person.lastName }}<br><small>{{ r.person.organization }}</small></td></ng-container>
      <ng-container matColumnDef="email"><th mat-header-cell *matHeaderCellDef>E-mail</th>
        <td mat-cell *matCellDef="let r">{{ r.person.email }}<br><small>{{ r.person.city }}, {{ r.person.country }}</small></td></ng-container>
      <ng-container matColumnDef="payment"><th mat-header-cell *matHeaderCellDef>Payment</th>
        <td mat-cell *matCellDef="let r">{{ r.person.paymentMethod }}</td></ng-container>
      <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let r">
          <button mat-button (click)="edit(r)">Edit</button>
          <button mat-button (click)="invoice(r, false)">Invoice</button>
          <button mat-button (click)="invoice(r, true)">Student invoice</button>
          <button mat-button (click)="remove(r)">Delete</button></td></ng-container>
      <tr mat-header-row *matHeaderRowDef="cols"></tr>
      <tr mat-row *matRowDef="let r; columns: cols"></tr>
    </table>
    @if (editingId()) {
      <h3>Edit participant {{ editingId() }}</h3>
      <form [formGroup]="person" (ngSubmit)="save()">
        <app-person-form [group]="person" [countries]="countries()" />
        <button mat-flat-button type="submit" [disabled]="person.invalid">Save</button>
        <button mat-button type="button" (click)="editingId.set(0)">Cancel</button>
      </form>
    }`,
  styles: `table { width: 100%; }`,
})
export class AdminParticipantsPage extends AdminBase implements OnInit {
  private fb = inject(FormBuilder);
  rows = signal<Participant[]>([]);
  countries = signal<Country[]>([]);
  editingId = signal(0);
  selected = new Set<number>();
  person = personGroup(this.fb);
  cols = ['sel', 'name', 'email', 'payment', 'actions'];
  ngOnInit() { this.reload(); this.api.countries().subscribe((c) => this.countries.set(c)); }
  reload() { this.api.participants().subscribe((r) => this.rows.set(r)); }
  toggle(id: number, on: boolean) { on ? this.selected.add(id) : this.selected.delete(id); }
  edit(r: Participant) { this.person.patchValue(r.person); this.editingId.set(r.person.personId); }
  save() { this.run(this.api.updateParticipant(this.editingId(), this.person.getRawValue()), () => { this.editingId.set(0); this.reload(); }, 'Saved'); }
  remove(r: Participant) {
    if (confirm(`Delete ${r.person.firstName} ${r.person.lastName}?`)) this.run(this.api.deleteParticipant(r.person.personId), () => this.reload());
  }
  invoice(r: Participant, student: boolean) {
    this.api.download(`/api/admin/participants/${r.person.personId}/invoice?student=${student}`, `invoice-${r.person.personId}.pdf`);
  }
  badges() {
    const ids = [...this.selected].join(',');
    this.api.download('/api/admin/badges' + (ids ? `?ids=${ids}` : ''), 'badges.pdf');
  }
}

@Component({
  imports: [MatTableModule],
  template: `
    <h2>Ranking</h2>
    <table mat-table [dataSource]="rows()">
      <ng-container matColumnDef="title"><th mat-header-cell *matHeaderCellDef>Paper</th>
        <td mat-cell *matCellDef="let r">{{ r.title }}</td></ng-container>
      <ng-container matColumnDef="grade"><th mat-header-cell *matHeaderCellDef>Grade</th>
        <td mat-cell *matCellDef="let r">{{ r.overallGrade }}</td></ng-container>
      <ng-container matColumnDef="status"><th mat-header-cell *matHeaderCellDef>Status</th>
        <td mat-cell *matCellDef="let r">{{ r.reviewStatus }}</td></ng-container>
      <ng-container matColumnDef="by"><th mat-header-cell *matHeaderCellDef>Reviewer</th>
        <td mat-cell *matCellDef="let r">{{ r.reviewedBy }}</td></ng-container>
      <ng-container matColumnDef="comments"><th mat-header-cell *matHeaderCellDef>Comments</th>
        <td mat-cell *matCellDef="let r"><small>{{ r.detailedComments }}</small></td></ng-container>
      <tr mat-header-row *matHeaderRowDef="cols"></tr>
      <tr mat-row *matRowDef="let r; columns: cols"></tr>
    </table>`,
  styles: `table { width: 100%; }`,
})
export class AdminRankingPage implements OnInit {
  private api = inject(Api);
  rows = signal<RankingRow[]>([]);
  cols = ['title', 'grade', 'status', 'by', 'comments'];
  ngOnInit() { this.api.ranking().subscribe((r) => this.rows.set(r)); }
}

@Component({
  imports: [MatTableModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  template: `
    <h2>Views</h2>
    <mat-form-field><mat-label>View</mat-label>
      <mat-select (selectionChange)="show($event.value)">
        @for (n of names(); track n) { <mat-option [value]="n">{{ n }}</mat-option> }
      </mat-select></mat-form-field>
    @if (result(); as t) {
      <button mat-stroked-button (click)="csv(t.name)">Download CSV</button>
      <div class="scroll"><table mat-table [dataSource]="t.rows">
        @for (c of t.columns; track $index) {
          <ng-container [matColumnDef]="'c' + $index"><th mat-header-cell *matHeaderCellDef>{{ c }}</th>
            <td mat-cell *matCellDef="let r">{{ r[$index] }}</td></ng-container>
        }
        <tr mat-header-row *matHeaderRowDef="colIds()"></tr>
        <tr mat-row *matRowDef="let r; columns: colIds()"></tr>
      </table></div>
    }`,
  styles: `.scroll { overflow: auto; }`,
})
export class AdminViewsPage implements OnInit {
  private api = inject(Api);
  names = signal<string[]>([]);
  result = signal<TableResult | null>(null);
  colIds = signal<string[]>([]);
  ngOnInit() { this.api.views().subscribe((n) => this.names.set(n)); }
  show(name: string) {
    this.api.view(name).subscribe((t) => { this.colIds.set(t.columns.map((_, i) => 'c' + i)); this.result.set(t); });
  }
  csv(name: string) { this.api.download(`/api/admin/views/${encodeURIComponent(name)}/csv`, name + '.csv'); }
}
