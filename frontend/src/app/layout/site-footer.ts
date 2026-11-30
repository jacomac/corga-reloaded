import { Component, input } from '@angular/core';
import { Config } from '../api';

@Component({
  selector: 'app-site-footer',
  templateUrl: './footer.html',
})
export class SiteFooter {
  readonly conference = input<Config | null>(null);

  protected contactLink(): string | null {
    const c = this.conference();
    return c?.contactEmail
      ? `mailto:${encodeURIComponent(c.contactEmail)}?subject=${encodeURIComponent('[' + c.name + ']')}`
      : null;
  }
}
