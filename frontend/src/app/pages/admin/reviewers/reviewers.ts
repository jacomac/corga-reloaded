import { AdminBase } from '../admin-base';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatTableModule } from '@angular/material/table';
import { Country, Reviewer } from '../../../api';
import { PersonForm, personGroup } from '../../../shared/person-form/person-form';

@Component({
  imports: [ReactiveFormsModule, MatTableModule, MatButtonModule, MatCheckboxModule, MatExpansionModule, PersonForm],
  templateUrl: './reviewers.html',
  styleUrl: './reviewers.scss',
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
