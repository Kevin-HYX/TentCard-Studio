import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
const DATABASE = 'namecard-studio';
const LEGACY = { projects:'namecard.projects.v1', presets:'namecard.specs.v1', workspace:null };

function open(factory: IDBFactory): Promise<IDBDatabase> {
 return new Promise((resolve,reject) => {
  let blocked = false;
  const request = factory.open(DATABASE,2);
  request.onupgradeneeded = () => {
   const db = request.result;
   for (const area of ['projects','presets','workspace'])
    if (!db.objectStoreNames.contains(area)) db.createObjectStore(area,{keyPath:'key'});
   if (!db.objectStoreNames.contains('metadata')) db.createObjectStore('metadata');
  };
  request.onerror = () => reject(request.error);
  request.onblocked = () => { blocked = true; reject(new UserError(COPY.storage.upgradeBlocked)); };
  request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => request.result.close(); resolve(request.result); };
 });
}
function checkArea(area: string): asserts area is keyof typeof LEGACY { if (!Object.hasOwn(LEGACY,area)) throw new UserError(COPY.storage.unknownArea); }

// 依赖显式传入，以便通过 IndexedDB 模拟器验证事务和迁移，不操作用户浏览器。
export function createStorage(factory: IDBFactory, legacy: Pick<Storage, 'getItem'>) {
 const revisions = new Map<string, number>();
 return {
  async read(area: string) {
   checkArea(area); const db = await open(factory);
   try {
    const snapshot = await new Promise<{ initialized: boolean; revision: number; rows: { position: number; value: unknown }[] }>((resolve,reject) => {
     const tx = db.transaction([area,'metadata'],'readonly');
     const meta = tx.objectStore('metadata').get(area);
     const revision = tx.objectStore('metadata').get(area + ':revision');
     const rows = tx.objectStore(area).getAll();
     tx.oncomplete = () => resolve({ initialized:meta.result === true, rows:rows.result, revision:revision.result ?? 0 });
     tx.onabort = () => reject(tx.error ?? new UserError(COPY.storage.readFailed));
     tx.onerror = () => {};
    });
    revisions.set(area,snapshot.revision);
    if (snapshot.initialized) return { json:JSON.stringify(snapshot.rows.sort((a,b) => a.position-b.position).map(x => x.value)), needsMigration:false };
    return { json:LEGACY[area] ? legacy.getItem(LEGACY[area]) : null, needsMigration:area !== 'workspace' };
   } finally { db.close(); }
  },
  async write(area: string, json: string) {
   checkArea(area); const values = JSON.parse(json);
   if (!Array.isArray(values)) throw new UserError(COPY.storage.invalidData);
   const records = values.map((value,position) => ({ key:area === 'projects' ? value.Id : value.Name, position,value }));
   if (records.some(x => typeof x.key !== 'string' || !x.key.trim()) || new Set(records.map(x => x.key)).size !== records.length) throw new UserError(COPY.storage.invalidKeys);
   const db = await open(factory);
   try {
    await new Promise<void>((resolve,reject) => {
     const tx = db.transaction([area,'metadata'],'readwrite');
     let nextRevision: number;
     tx.oncomplete = () => { revisions.set(area,nextRevision); resolve(); }; tx.onabort = () => reject(tx.error ?? new UserError(COPY.storage.writeFailed)); tx.onerror = () => {};
     const revision = tx.objectStore('metadata').get(area + ':revision');
     revision.onsuccess = () => { try {
      const current = revision.result ?? 0;
      if (current !== (revisions.get(area) ?? 0)) throw new UserError(COPY.storage.revisionConflict);
      nextRevision = current + 1;
      const store = tx.objectStore(area); store.clear();
      for (const record of records) store.put(record);
      tx.objectStore('metadata').put(true,area);
      tx.objectStore('metadata').put(nextRevision,area + ':revision');
     } catch (error) { tx.abort(); reject(error); } };
    });
   } finally { db.close(); }
  }
 };
}


