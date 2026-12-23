/// <reference lib="webworker" />
import type { ToHost } from '../network-protocol/messages';
import { HostSession } from './session';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const session = new HostSession((m, transfer) => scope.postMessage(m, transfer ?? []));
scope.onmessage = (e: MessageEvent<ToHost>) => session.handle(e.data);
