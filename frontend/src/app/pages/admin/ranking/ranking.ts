import { Component, OnInit, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { Api, RankingRow } from '../../../api';

@Component({
  imports: [MatTableModule],
  templateUrl: './ranking.html',
  styleUrl: './ranking.scss',
})
export class AdminRankingPage implements OnInit {
  private api = inject(Api);
  rows = signal<RankingRow[]>([]);
  cols = ['title', 'grade', 'status', 'by', 'comments'];
  ngOnInit() { this.api.ranking().subscribe((r) => this.rows.set(r)); }
}
