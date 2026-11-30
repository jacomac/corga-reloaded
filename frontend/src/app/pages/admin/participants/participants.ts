import { AdminBase } from '../admin-base';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatTableModule } from '@angular/material/table';
import { Country, Participant } from '../../../api';
import { PersonForm, personGroup } from '../../../shared/person-form/person-form';

@Component({
  imports: [ReactiveFormsModule, MatTableModule, MatButtonModule, MatCheckboxModule, MatExpansionModule, PersonForm],
  templateUrl: './participants.html',
  styleUrl: './participants.scss',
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
