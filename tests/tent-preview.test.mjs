import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometry, create } from '../src/lib/scene/tent-preview.ts';

test('折叠几何保持宽高比例，两面底边等高，180度完全摊平', () => {
 for (const [w,h] of [[150,100],[30,350],[500,20]]) {
  const folded = geometry(w,h,60);
  assert.ok(Math.abs(folded.width / folded.height - w / h) < 1e-9);
  assert.ok(Math.abs(folded.depth - folded.height) < 1e-9);
  const flat = geometry(w,h,180);
  assert.ok(Math.abs(flat.rise) < 1e-9);
  assert.equal(flat.depth, flat.height * 2);
 }
 assert.throws(() => geometry(0,100,60));
});

class Element {
 listeners = new Map(); properties = new Map(); classes = new Set();
 clientWidth = 700; clientHeight = 500; value = '60';
 style = { setProperty: (k,v) => this.properties.set(k,v) };
 classList = { add: x => this.classes.add(x), remove: x => this.classes.delete(x) };
 addEventListener(k,fn) { this.listeners.set(k,fn); }
 removeEventListener(k) { this.listeners.delete(k); }
 fire(k,e={}) { this.listeners.get(k)?.({ preventDefault() {}, ...e }); }
 setPointerCapture(id) { this.pointer = id; }
 hasPointerCapture(id) { return this.pointer === id; }
 releasePointerCapture() { this.pointer = null; }
 focus() {}
}

test('旋转缩放与展开交互，更新纹理时保留视角，卸载移除事件监听', () => {
 let disconnected = false;
 globalThis.ResizeObserver = class { observe() {} disconnect() { disconnected = true; } };
 const root = new Element(); root.dataset = { width:'150', height:'100' };
 const elements = new Map(['.tent-viewport','.tent-world','input','output','.tent-reset'].map(x => [x,new Element()]));
 root.querySelector = x => elements.get(x);
 const api = create(root), viewport = elements.get('.tent-viewport'), world = elements.get('.tent-world');
 const initial = world.style.transform;
 viewport.fire('pointerdown', { button:0, pointerId:1, clientX:20, clientY:20 });
 viewport.fire('pointermove', { pointerId:1, clientX:120, clientY:40 });
 assert.notEqual(initial,world.style.transform);
 viewport.fire('pointercancel', { pointerId:1 });
 assert.equal(root.classes.has('tent-dragging'),false);
 const dragged = world.style.transform;
 api.update(); assert.equal(world.style.transform,dragged);
 viewport.fire('wheel', {deltaY:-100,deltaMode:0}); assert.notEqual(world.style.transform,dragged);
 api.setAngle(180);
 assert.equal(world.properties.get('--tent-fold'),'90deg');
 api.setAngle(300); assert.equal(world.properties.get("--tent-fold"),"90deg");
 assert.throws(() => api.setAngle(NaN), /展开角度无效/);
 viewport.fire('keydown', {key:'Home'}); assert.equal(world.style.transform.includes('rotateX(-18deg) rotateY(-25deg)'),true);
 api.dispose(); assert.equal(disconnected,true);
 for (const element of elements.values()) assert.equal(element.listeners.size,0);
});

