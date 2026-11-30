import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Api, TableResult } from '../../../api';

@Component({
  imports: [MatTableModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  templateUrl: './views.html',
  styleUrl: './views.scss',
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
