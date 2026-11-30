import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, Subject, filter, map, merge, share, startWith } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LiveUpdates {
  private snack = inject(MatSnackBar);
  private localChanges = new Subject<string>();
  private serverChanges = new Observable<string>((subscriber) => {
    if (typeof EventSource === 'undefined') {
      this.snack.open('Live updates are not supported by this browser. Refresh to see changes.', 'OK', { duration: 6000 });
      return;
    }
    const source = new EventSource('/api/events');
    let disconnected = false;
    source.onopen = () => {
      disconnected = false;
      subscriber.next('*');
    };
    source.onmessage = (event: MessageEvent<string>) => subscriber.next(event.data);
    source.onerror = () => {
      if (!disconnected) {
        this.snack.open('Live updates disconnected. Reconnecting automatically.', 'OK', { duration: 6000 });
        disconnected = true;
      }
    };
    return () => source.close();
  }).pipe(share());

  watch(resource: string): Observable<void> {
    return merge(this.serverChanges, this.localChanges).pipe(
      filter((changed) => changed === '*' || changed === resource),
      map(() => undefined),
      startWith(undefined),
    );
  }

  refresh(resource: string) {
    this.localChanges.next(resource);
  }
}
