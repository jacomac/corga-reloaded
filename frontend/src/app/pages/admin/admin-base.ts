import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { Api, errorText } from '../../api';

export class AdminBase {
  protected api = inject(Api);
  protected snack = inject(MatSnackBar);
  protected msg(t: string) { this.snack.open(t, 'OK', { duration: 4000 }); }
  protected run(o: Observable<unknown>, then: () => void, ok = 'Done') {
    o.subscribe({ next: () => { this.msg(ok); then(); }, error: (e) => this.msg(errorText(e)) });
  }
}
