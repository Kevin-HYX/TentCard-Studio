import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SingleCardPreview } from '../../src/components/preview/SingleCardPreview';
import { defaultSpec } from '../../src/lib/domain/model';
import { createCardScene, footprintDepth, type CameraView } from '../../src/lib/scene/card-scene';

test('占地深度按折后高度和两纸面夹角计算', () => {
  for (const height of [20, 100, 350]) {
    assert.equal(footprintDepth(height, 0), 0);
    assert.ok(Math.abs(footprintDepth(height, 60) - height) < 1e-9);
    assert.equal(footprintDepth(height, 180), height * 2);
    assert.ok(Math.abs(footprintDepth(height, 30) / height - .51763809) < 1e-8);
  }
});

function mountScene(t: TestContext) {
  const frames = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  t.mock.method(globalThis.performance, 'now', () => 0);
  const original = new Map<string, PropertyDescriptor | undefined>();
  function install(key: string, value: unknown) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  function restoreGlobals() {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
  install('ResizeObserver', class { observe() {} disconnect() {} });
  install('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++frameId, fn); return frameId; });
  install('cancelAnimationFrame', (id: number) => frames.delete(id));
  const step = (ms: number) => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(fn => fn(ms));
  };
  const listeners = new Map<string, (event: object) => void>();
  const nodes = new Map<string, ReturnType<typeof element>>();
  function element() {
    const attributes = new Map<string, string>();
    return {
      attributes, style: { transform: '', height: '', setProperty: (k: string, v: string) => attributes.set(k, v) },
      clientWidth: 700, clientHeight: 500, offsetTop: 0, dataset: { width: '300', height: '200' },
      setAttribute: (k: string, v: string) => attributes.set(k, v),
      addEventListener: (k: string, fn: (event: object) => void) => listeners.set(k, fn),
      removeEventListener: (k: string) => listeners.delete(k),
      classList: { add() {}, remove() {} }, setPointerCapture() {}, hasPointerCapture: () => false,
    };
  }
  function node(key: string) {
    if (!nodes.has(key)) nodes.set(key, element());
    return nodes.get(key)!;
  }
  const root = { ...element(), querySelector: node };
  const events: boolean[] = [];
  const selections: (CameraView | null)[] = [];
  node('.card-scene-space').offsetTop = 92;
  node('.card-scene-space').clientHeight = 320;
  const scene = createCardScene(root as unknown as HTMLDivElement, 2, value => events.push(value), value => selections.push(value));
  const camera = node('.card-scene-camera').style;
  const scale = () => Number(/scale3d\(([^,]+)/.exec(camera.transform)![1]);
  const rotation = (axis: 'X' | 'Y') => Number(new RegExp(`rotate${axis}\\(([^)]+)deg\\)`).exec(camera.transform)![1]);
  const fire = (event: string, props = {}) => listeners.get(event)?.({ preventDefault() {}, ...props });
  t.after(() => { scene.dispose(); restoreGlobals(); });
  return { root, scene, camera, step, node, scale, rotation, fire, listeners, selections, events, frames };
}

test('空闲鼠标移动与离开不改变相机，宽台卡完整旋转与俯仰时尺度恒定', t => {
  const { root, scene, camera, scale, rotation, fire, selections, listeners } = mountScene(t);
  root.dataset.width = '420'; root.dataset.height = '35'; scene.update();
  assert.equal(root.attributes.get('--scene-center-y'), '252px');
  const initial = camera.transform, initialScale = scale();
  const mouse = { pointerId: 1, clientX: 0, clientY: 0, pointerType: 'mouse' };
  fire('pointermove', mouse); fire('pointerleave', mouse);
  assert.equal(camera.transform, initial);
  assert.equal(listeners.has('pointerleave'), false);
  fire('pointerdown', { ...mouse, button: 0 });
  assert.deepEqual(selections, []);
  for (let x = 10; x <= 800; x += 10) {
    fire('pointermove', { ...mouse, clientX: x, clientY: x / 2 });
    assert.equal(scale(), initialScale);
  }
  assert.equal(rotation('X'), -90);
  assert.equal(selections.at(-1), null);
  fire('pointerup', mouse);
  const dragged = camera.transform;
  fire('pointermove', mouse);
  assert.equal(camera.transform, dragged);
});

test('四个快捷视角沿最短弧旋转，保留缩放和折角，俯视标尺投影准确', t => {
  const { scene, scale, rotation, node, fire, step, selections, events } = mountScene(t);
  scene.setAngle(180);
  const unit = scale();
  fire('wheel', { deltaY: -300, deltaMode: 0 });
  const zoomed = scale();
  assert.ok(zoomed > unit);
  for (const [name, yaw, pitch] of [['back', -180, -12], ['quarter', -45, -16], ['front', 0, -12], ['overhead', 0, -90]] as const) {
    const start = rotation('Y');
    scene.setView(name);
    step(100);
    assert.ok(Math.abs(rotation('Y') - start) <= Math.abs(yaw - start));
    assert.equal(scale(), zoomed);
    assert.equal(events.at(-1), true);
    step(360);
    assert.equal(rotation('Y'), yaw);
    assert.equal(rotation('X'), pitch);
    assert.equal(selections.at(-1), name);
    assert.equal(node('.card-scene-footprint').style.height, '400px');
  }
  const rail = node('.depth-rail').attributes.get('d')!.split(' ');
  // 180° 摊平且垂直俯视时，深度线的端点位于中心前后各一张纸的高度。
  assert.ok(Math.abs(Number(rail[2]) + 200 * zoomed) < 1e-8);
  assert.ok(Math.abs(Number(rail[5]) - 200 * zoomed) < 1e-8);
  for (const path of ['.angle-arc', '.angle-ticks', '.depth-rail']) assert.doesNotMatch(node(path).attributes.get('d')!, /NaN|Infinity/);
  fire('keydown', { key: 'ArrowRight' });
  assert.equal(selections.at(-1), null);
  fire('keydown', { key: 'Home' }); step(360);
  assert.equal(selections.at(-1), 'quarter');
  assert.equal(scale(), unit);
});

test('快捷视角和形态弹簧可中断，减少动态效果立即到位并清理帧和监听', t => {
  const { scene, step, camera, node, events, frames, listeners, rotation, selections } = mountScene(t);
  scene.setAngle(180); scene.setView('back'); step(120);
  scene.restore();
  step(150);
  const partial = camera.transform;
  scene.setMode(0);
  assert.equal(camera.transform, partial);
  step(680);
  assert.match(camera.transform, /rotateX\(0deg\)/);
  const flatYaw = Number(/rotateY\(([^)]+)deg\)/.exec(camera.transform)![1]);
  assert.ok(Math.abs(flatYaw - 360 * Math.round(flatYaw / 360)) < 1e-8);
  scene.setMode(1);
  scene.setReducedMotion(true);
  assert.equal(frames.size, 0);
  assert.match(node('.card-leaf-back').style.transform, /rotateX\(-180deg\)/);
  scene.setMode(2);
  assert.equal(node('.card-scene-footprint').style.height, '400px');
  scene.setView('overhead');
  assert.equal(rotation('X'), -90);
  assert.equal(selections.at(-1), 'overhead');
  assert.equal(events.at(-1), true);
  scene.dispose();
  assert.equal(listeners.size, 0);
  assert.equal(frames.size, 0);
});

test('角度与尺寸只控制立体占地框和标尺，纸面、接触影及展开角度保留', () => {
  for (const mode of [0, 1, 2] as const) {
    for (const showGuides of [false, true]) {
      const html = renderToStaticMarkup(createElement(SingleCardPreview, {
        spec: defaultSpec(), layout: { lines: [], issues: [], mainSize: 12, englishSize: 12, fits: true },
        name: '样张', mode, showGuides, onToggleGuides() {},
      }));
      for (const layer of ['card-scene-footprint', 'card-scene-rulers']) {
        assert.ok(html.includes(`class="${layer}" data-visible="${mode === 2 && showGuides}"`));
      }
      assert.ok(html.includes(`aria-pressed="${showGuides}"`));
      assert.ok(html.includes(`class="card-scene-dimensions" data-visible="${mode !== 2}"`));
      assert.ok(html.includes('class="card-scene-shadow"'));
      assert.ok(html.includes('class="card-scene-angle"'));
      assert.equal(html.match(/<canvas\b/g)?.length, 2);
    }
  }
});
