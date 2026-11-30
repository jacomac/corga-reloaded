import { AdminBase } from '../admin-base';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { PaperOverview, Reviewer } from '../../../api';

@Component({
  imports: [MatTableModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormsModule, MatSelectModule],
  templateUrl: './papers.html',
  styleUrl: './papers.scss',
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
