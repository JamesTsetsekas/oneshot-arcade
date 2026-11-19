import {stages,type Progress} from './missions.ts';
export type Snapshot={v:1;progress:Progress};
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
const key='meridian.run.v1';
export function loadSave(store:StorageLike):Snapshot|null {
  for (const slot of [key,key+'.backup']) {
    try {
      const raw=store.getItem(slot);
      if (!raw) continue;
      const value=JSON.parse(raw);
      const p=value.progress;
      if(value.v===1&&p&&stages.has(p.stage)&&[p.cash,p.trust,p.runs].every(n=>Number.isSafeInteger(n)&&n>=0)) return value;
    } catch { /* A damaged primary can fall back to the backup. */ }
  }
  return null;
}
export function writeSave(store:StorageLike,progress:Progress):boolean {
  try {
    const previous=loadSave(store);
    if(previous) store.setItem(key+'.backup',JSON.stringify(previous));
    store.setItem(key,JSON.stringify({v:1,progress}));
    return true;
  } catch { return false; }
}
