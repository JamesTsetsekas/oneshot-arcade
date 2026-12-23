import type { FromHost, ToHost } from '../network-protocol/messages';
import { HostSession } from './session';

/** What the client needs from any host: in-page, worker, or a future WebSocket. */
export interface Transport {
  readonly kind: 'worker' | 'inline';
  send(m: ToHost): void;
  onMessage: (m: FromHost) => void;
  close(): void;
}

class InlineTransport implements Transport {
  readonly kind = 'inline';
  onMessage: (m: FromHost) => void = () => {};
  private session = new HostSession((m) => this.onMessage(m));
  send(m: ToHost): void { this.session.handle(m); }
  close(): void { this.session.handle({ t: 'stop' }); }
}

class WorkerTransport implements Transport {
  readonly kind = 'worker';
  onMessage: (m: FromHost) => void = () => {};
  constructor(private readonly worker: Worker) {
    worker.onmessage = (e: MessageEvent<FromHost>) => this.onMessage(e.data);
    worker.onerror = (e) => this.onMessage({ t: 'error', message: e.message || 'The simulation worker stopped unexpectedly.' });
  }
  send(m: ToHost): void { this.worker.postMessage(m); }
  close(): void { this.worker.terminate(); }
}

export function createTransport(): Transport {
  try {
    return new WorkerTransport(new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
  } catch {
    return new InlineTransport();
  }
}
