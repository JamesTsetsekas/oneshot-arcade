import { buildZone } from './index';
self.onmessage = (e: MessageEvent<{ key: string; id: Parameters<typeof buildZone>[0]; seed: number; veteran: boolean }>) => {
  const { key, id, seed, veteran } = e.data;
  try { (self as unknown as Worker).postMessage({ key, plan: buildZone(id, seed, veteran) }); } catch (err) { (self as unknown as Worker).postMessage({ key, error: String(err) }); }
};
