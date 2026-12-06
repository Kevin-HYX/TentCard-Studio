import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {createStorage} from '../../src/lib/state/studio-storage.ts';

function fixture() {
 const values = new Map();
 const legacy = {getItem:key => values.get(key) ?? null};
 return { values, store:createStorage(new IDBFactory(),legacy) };
}
test('旧数据先返回待迁移快照，写入成功后采用 IndexedDB，保留旧副本',async () => {
 const {store,values} = fixture();
 const old = JSON.stringify([{Id:'old',Project:{Name:'原项目'}}]); values.set('namecard.projects.v1',old);
 assert.deepEqual(await store.read('projects'),{json:old,needsMigration:true});
 await store.write('projects',old); values.set('namecard.projects.v1','不同的旧数据');
 assert.deepEqual(await store.read('projects'),{json:old,needsMigration:false});
 assert.equal(values.get('namecard.projects.v1'),'不同的旧数据');
});
test('大量项目内容超出32KB仍可完整往返，顺序和中文保留',async () => {
 const {store} = fixture();
 const data = [{Id:'b',Project:{Name:'中文项目',Cards:Array.from({length:120},(_,i) => ({Name:`第${i}张`+'名称'.repeat(200)}))}},{Id:'a',Project:{Name:'第二项'}}];
 const json = JSON.stringify(data); assert.ok(Buffer.byteLength(json)>32768);
 await store.write('projects',json); assert.deepEqual(JSON.parse((await store.read('projects')).json),data);
});
test('空列表持久化后不会重新导入旧数据，项目与规格互不影响',async () => {
 const {store,values} = fixture(); values.set('namecard.projects.v1','[{"Id":"old"}]');
 await store.write('projects','[]'); await store.write('presets','[{"Name":"标准规格"}]');
 assert.deepEqual(await store.read('projects'),{json:'[]',needsMigration:false});
 assert.deepEqual(JSON.parse((await store.read('presets')).json),[{Name:'标准规格'}]);
});
test('无效写入不会清空已有记录',async () => {
 const {store} = fixture(); await store.write('projects','[{"Id":"safe"}]');
 await assert.rejects(store.write('projects','[{"Id":"same"},{"Id":"same"}]'));
 await assert.rejects(store.write('projects','损坏JSON'));
 assert.equal((await store.read('projects')).json,'[{"Id":"safe"}]');
});
test('两个窗口读取同一版本后，旧窗口不能覆盖新版本',async () => {
 const factory = new IDBFactory(), legacy = {getItem:() => null};
 const first = createStorage(factory,legacy), second = createStorage(factory,legacy);
 await first.read('projects'); await second.read('projects');
 await first.write('projects','[{"Id":"最新版本"}]');
 await assert.rejects(second.write('projects','[{"Id":"旧窗口"}]'),/其他窗口已修改数据/);
 assert.equal((await first.read('projects')).json,'[{"Id":"最新版本"}]');
 await second.read('projects'); await second.write('projects','[{"Id":"重新读取后保存"}]');
 assert.equal((await first.read('projects')).json,'[{"Id":"重新读取后保存"}]');
});

test('升级旧数据库时保留项目，并独立保存工作位置',async () => {
 const factory = new IDBFactory();
 await new Promise((resolve,reject) => {
  const request = factory.open('namecard-studio',1);
  request.onupgradeneeded = () => {
   const db = request.result;
   db.createObjectStore('projects',{keyPath:'key'}).put({key:'old',position:0,value:{Id:'old'}});
   db.createObjectStore('presets',{keyPath:'key'});
   db.createObjectStore('metadata').put(true,'projects');
  };
  request.onsuccess = () => {request.result.close(); resolve();}; request.onerror = () => reject(request.error);
 });
 const store = createStorage(factory,{getItem:() => null});
 assert.equal((await store.read('projects')).json,'[{"Id":"old"}]');
 assert.equal((await store.read('workspace')).json,null);
 const state = '[{"Name":"project-id","Grid":true,"SelectedCardId":"card-id"}]';
 await store.write('workspace',state);
 assert.equal((await store.read('workspace')).json,state);
 assert.equal((await store.read('projects')).json,'[{"Id":"old"}]');
});

