import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { vi } from 'vitest';
import { LiveUpdates } from './live-updates';

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = vi.fn();

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }
}

describe('LiveUpdates', () => {
  let updates: LiveUpdates;
  let subscriptions: Subscription;
  const open = vi.fn();

  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    open.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: MatSnackBar, useValue: { open } }],
    });
    updates = TestBed.inject(LiveUpdates);
    subscriptions = new Subscription();
  });

  afterEach(() => {
    subscriptions.unsubscribe();
    vi.unstubAllGlobals();
  });

  it('shares one connection and refreshes only matching resources or all resources on reconnect', () => {
    const programme = vi.fn();
    const papers = vi.fn();
    subscriptions.add(updates.watch('programme').subscribe(programme));
    subscriptions.add(updates.watch('papers').subscribe(papers));
    expect(FakeEventSource.instances).toHaveLength(1);
    const source = FakeEventSource.instances[0];
    expect(source.url).toBe('/api/events');
    expect(programme).toHaveBeenCalledTimes(1);
    expect(papers).toHaveBeenCalledTimes(1);

    source.onopen?.(new Event('open'));
    source.onmessage?.(new MessageEvent('message', { data: 'programme' }));
    expect(programme).toHaveBeenCalledTimes(3);
    expect(papers).toHaveBeenCalledTimes(2);
    updates.refresh('papers');
    expect(papers).toHaveBeenCalledTimes(3);
    expect(programme).toHaveBeenCalledTimes(3);
  });

  it('closes the connection only when the last subscriber leaves and opens a fresh one later', () => {
    const first = updates.watch('programme').subscribe();
    const second = updates.watch('programme').subscribe();
    const source = FakeEventSource.instances[0];
    first.unsubscribe();
    expect(source.close).not.toHaveBeenCalled();
    second.unsubscribe();
    expect(source.close).toHaveBeenCalledOnce();
    subscriptions.add(updates.watch('programme').subscribe());
    expect(FakeEventSource.instances).toHaveLength(2);
  });

  it('reports a disconnection once per outage and refreshes after the connection returns', () => {
    const refresh = vi.fn();
    subscriptions.add(updates.watch('programme').subscribe(refresh));
    const source = FakeEventSource.instances[0];
    source.onerror?.(new Event('error'));
    source.onerror?.(new Event('error'));
    expect(open).toHaveBeenCalledOnce();
    expect(source.close).not.toHaveBeenCalled();
    source.onopen?.(new Event('open'));
    expect(refresh).toHaveBeenCalledTimes(2);
    source.onerror?.(new Event('error'));
    expect(open).toHaveBeenCalledTimes(2);
  });
});
