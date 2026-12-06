import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { newCard, newProject, type PrintSpec } from '../../src/lib/domain/model';
import { pt, type CardLayout } from '../../src/lib/layout/layout';
import { sheetGeometry, spreadRects, hitSheet } from '../../src/lib/scene/sheet-spread';
import { SheetTextures } from '../../src/lib/scene/sheet-textures';
import { createSheetScene } from '../../src/lib/scene/sheet-scene';

test('摊纸阈值使用实际纸面留白；窄窗、横纸和单页回到居中模式', () => {
  assert.equal(sheetGeometry(385, 321, 210, 297, 3).spread, false);
  assert.equal(sheetGeometry(386, 321, 210, 297, 3).spread, true);
  assert.equal(sheetGeometry(386, 321, 297, 210, 3).spread, false);
  assert.equal(sheetGeometry(750, 500, 297, 420, 1).spread, false);
  assert.equal(sheetGeometry(750, 500, 297, 420, 2).spread, true);
});

test('相邻纸张的可见部分可点击，区分中心页并排除阴影、间隙和画布外', () => {
  const box = sheetGeometry(386, 321, 210, 297, 6);
  const rects = spreadRects(box, 2, 6);
  const hit = (x: number, y: number) => hitSheet(rects, x, y, box.viewWidth)?.page;
  assert.deepEqual(rects.map(r => r.page), [1, 2, 3]);
  assert.equal(hit(1, 160), 1);
  assert.equal(hit(385, 160), 3);
  assert.equal(hit(1, 5), undefined);
  assert.equal(hit(193, 160), 2);
  assert.equal(hit(80, 160), undefined);
  assert.equal(hit(-1, 160), undefined);
  assert.equal(hit(386, 160), undefined);
  const wide = sheetGeometry(1060, 321, 210, 297, 6);
  const five = spreadRects(wide, 2, 6);
  assert.deepEqual(five.map(r => r.page), [0, 1, 2, 3, 4]);
  assert.equal(hitSheet(five, 5, 160, wide.viewWidth)?.page, 0);
  assert.deepEqual(spreadRects(wide, 5, 6).map(r => r.page), [3, 4, 5]);
  const moving = spreadRects(wide, 2.5, 6);
  for (const rect of [...five, ...moving]) {
    assert.equal(rect.width, wide.width);
    assert.equal(rect.height, wide.height);
    assert.equal(rect.y, (wide.viewHeight - wide.height) / 2);
  }
  assert.equal(moving[1].x - moving[0].x, wide.width + 20);
});

test('页纹理按最近使用保留八页，命中复用，淘汰后重新绘制', () => {
  let renders = 0;
  const cache = new SheetTextures(newProject('缓存'), [], () => ({ width: ++renders }) as HTMLCanvasElement);
  const first = cache.get(0);
  for (let i = 1; i < 8; i++) cache.get(i);
  assert.equal(cache.get(0), first);
  cache.get(8);
  assert.equal(cache.has(0), true);
  assert.equal(cache.has(1), false);
  assert.equal(renders, 9);
  cache.get(1);
  assert.equal(renders, 10);
});

test('每项有效打印设置、规格和排版批次使缓存失效，项目改名和等值设置可复用', () => {
  const project = newProject('签名');
  const layouts: CardLayout[] = [];
  const cache = new SheetTextures(project, layouts, () => ({}) as HTMLCanvasElement);
  const first = cache.get(0);
  assert.equal(cache.update({ ...project, Name: '新名称', Print: { ...project.Print } }, layouts), false);
  assert.equal(cache.get(0), first);
  for (const patch of [
    { Paper: 'A3' }, { Landscape: true }, { MarginMm: 12 }, { GapMm: 9 }, { MultiPerPage: false },
    { CropMarks: false }, { CropLengthMm: 5 }, { CropStyle: 'border' }, { FoldLine: false },
  ] satisfies Partial<PrintSpec>[]) {
    cache.update(project, layouts);
    cache.get(0);
    assert.equal(cache.update({ ...project, Print: { ...project.Print, ...patch } }, layouts), true);
    assert.equal(cache.has(0), false);
  }
  const border = { ...project, Print: { ...project.Print, CropStyle: 'border' as const } };
  cache.update(border, layouts);
  assert.equal(cache.update({ ...border, Print: { ...border.Print, BorderWidthPt: 1 } }, layouts), true);
  cache.update(project, layouts);
  assert.equal(cache.update({ ...project, Spec: { ...project.Spec, HeightMm: 90 } }, layouts), true);
  cache.update(project, layouts);
  cache.get(0);
  assert.equal(cache.update(project, [...layouts]), true);
  assert.equal(cache.has(0), false);
});

function sceneFixture(t: TestContext, viewWidth: number, dpr = 1) {
  const frames = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, { at: number; run: () => void }>();
  const idle = new Map<number, () => void>();
  let now = 0, id = 0, renders = 0, disconnected = false;
  const drawn: { image: HTMLCanvasElement; x: number; angle: number; alpha: number }[] = [];
  let x = 0, angle = 0;
  let onResize: () => void;
  const main = {
    setTransform() {}, save() {}, restore() {}, clearRect() { drawn.length = 0; },
    translate(value: number) { x = value; }, rotate(value: number) { angle = value; },
    globalAlpha: 1, drawImage(image: HTMLCanvasElement) { drawn.push({ image, x, angle, alpha: this.globalAlpha }); },
  };
  let captured: number | null = null;
  const canvas = {
    setPointerCapture(id: number) { captured = id; }, hasPointerCapture(id: number) { return id === captured; },
    releasePointerCapture() { captured = null; },
    clientWidth: viewWidth, clientHeight: 321, style: { cursor: '' }, getContext: () => main };
  const context = { setTransform() {}, fillRect() { renders++; }, scale() {}, save() {}, restore() {}, translate() {}, rotate() {}, drawImage() {}, beginPath() {}, setLineDash() {}, moveTo() {}, lineTo() {}, stroke() {} };
  const transforms: number[][] = [], strokes: number[] = [];
  const lensContext = { ...context, setTransform(...values: number[]) { transforms.push(values); },
    fillRect() {}, clearRect() {}, beginPath() {}, rect() {}, clip() {}, setLineDash() {}, moveTo() {}, lineTo() {},
    lineWidth: 0, stroke() { strokes.push(this.lineWidth); },
  };
  const loupe = { width: 0, height: 0, clientWidth: 160, clientHeight: 160, active: false,
    getContext: () => lensContext, setAttribute() { this.active = true; }, removeAttribute() { this.active = false; },
  };
  function install(name: string, value: unknown) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  t.mock.method(performance, 'now', () => now);
  install('document', { createElement: () => ({ getContext: () => context }) });
  install('getComputedStyle', () => ({ getPropertyValue: () => 'transparent' }));
  install('ResizeObserver', class {
    constructor(callback: () => void) { onResize = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  });
  install('requestAnimationFrame', (run: FrameRequestCallback) => { frames.set(++id, run); return id; });
  install('cancelAnimationFrame', (key: number) => frames.delete(key));
  install('window', {
    devicePixelRatio: dpr,
    setTimeout(run: () => void, ms: number) { timers.set(++id, { run, at: now + ms }); return id; },
    clearTimeout(key: number) { timers.delete(key); },
    requestIdleCallback(run: () => void) { idle.set(++id, run); return id; },
    cancelIdleCallback(key: number) { idle.delete(key); },
  });
  const project = newProject('摊纸');
  project.Print = { ...project.Print, FoldLine: false, CropMarks: false, MultiPerPage: false, MarginMm: 2 };
  project.Cards = Array.from({ length: 9 }, () => newCard());
  const layouts = project.Cards.map(() => ({ lines: [], fits: true, issues: [], mainSize: 12, englishSize: 12 }));
  const scene = createSheetScene(canvas as unknown as HTMLCanvasElement, loupe as unknown as HTMLCanvasElement);
  return {
    scene, drawn, canvas, loupe, transforms, strokes, capture: () => captured,
    tap(x: number, y: number) { scene.pointerDown(1, 0, x, y); return scene.pointerUp(1, x, y); },
    update: (page: number, patch: Partial<PrintSpec> = {}) =>
      scene.update({ ...project, Print: { ...project.Print, ...patch } }, layouts, page, 9),
    renders: () => renders,
    resize(width: number) { canvas.clientWidth = width; onResize(); },
    advance(ms: number) {
      now += ms;
      for (const [key, task] of [...timers]) if (task.at <= now) { timers.delete(key); task.run(); }
      for (const [key, fn] of [...frames]) { frames.delete(key); fn(now); }
    },
    flushIdle() {
      while (idle.size) {
        const [key, run] = idle.entries().next().value!;
        idle.delete(key); run();
      }
    },
    checkDisposed() {
      scene.dispose();
      assert.equal(disconnected, true);
      assert.deepEqual([frames.size, idle.size, timers.size], [0, 0, 0]);
    },
  };
}

test('摊纸优先准备三页、空闲时扩至五页；连点从当前位置接力，拖动只重绘当前页', t => {
  const f = sceneFixture(t, 600);
  f.update(3);
  assert.equal(f.renders(), 3);
  f.flushIdle();
  assert.equal(f.renders(), 5);
  const neighbor = f.drawn.find(item => item.x > 300)!.image;
  const beforeHover = f.drawn.map(item => item.alpha);
  f.scene.pointerMove(1, 560, 160);
  assert.deepEqual(beforeHover, [.55, 1, .55]);
  assert.deepEqual(f.drawn.map(item => item.alpha), beforeHover);
  assert.equal(f.canvas.style.cursor, 'default');
  f.scene.pointerMove(1, 300, 160);
  assert.equal(f.canvas.style.cursor, 'zoom-in');
  f.scene.pointerMove(1, 300, 0);
  assert.equal(f.canvas.style.cursor, 'default');
  f.scene.pointerLeave();
  assert.equal(f.canvas.style.cursor, 'default');
  assert.equal(f.tap(560, 160), 4);
  f.update(4);
  f.advance(100);
  const position = f.drawn.find(item => item.image === neighbor)!.x;
  assert.ok(position > 300 && position < 500);
  f.update(3);
  assert.equal(f.drawn.find(item => item.image === neighbor)!.x, position);
  f.advance(260);
  const before = f.renders();
  f.update(3, { MarginMm: 3 });
  f.advance(90);
  f.update(3, { MarginMm: 4 });
  f.advance(119);
  assert.equal(f.renders(), before + 2);
  assert.equal(f.drawn.length, 3);
  f.advance(1);
  assert.equal(f.renders(), before + 4);
  assert.equal(f.tap(560, 160), 4);
  f.checkDisposed();
});

test('窄窗页码交叉淡化，横竖切换约 620 ms；中途反向与减少动态效果保持正确终态', t => {
  const f = sceneFixture(t, 350);
  f.update(1);
  f.update(2);
  f.advance(100);
  assert.deepEqual(f.drawn.map(item => item.alpha), [1, .5]);
  f.advance(100);
  assert.equal(f.drawn.length, 1);
  f.update(0, { Landscape: true });
  f.advance(310);
  const halfway = f.drawn[0].angle;
  assert.ok(Math.abs(halfway - Math.PI / 4) < 1e-8);
  f.update(0);
  assert.equal(f.drawn[0].angle, halfway);
  f.advance(620);
  assert.equal(f.drawn[0].angle, 0);
  f.update(0, { Landscape: true });
  f.scene.setReducedMotion(true);
  assert.equal(f.drawn[0].angle, Math.PI / 2);
  f.update(1, { Landscape: true });
  assert.deepEqual(f.drawn.map(item => item.alpha), [1]);
  f.checkDisposed();
});

test('滑动中缩窄再放宽按实测留白切换；减少动态效果时邻页点击直接到位', t => {
  const f = sceneFixture(t, 600);
  f.update(3);
  const beforeClick = f.renders();
  f.update(4);
  assert.equal(f.renders(), beforeClick);
  f.advance(70);
  f.resize(350);
  assert.equal(f.tap(345, 160), undefined);
  f.advance(200);
  assert.equal(f.drawn.length, 1);
  assert.equal(f.drawn[0].x, 175);
  f.resize(600);
  assert.equal(f.tap(560, 160), 5);
  f.scene.setReducedMotion(true);
  const next = f.drawn.find(r => r.x > 300)!.image;
  f.update(5);
  assert.equal(f.drawn.find(r => r.image === next)!.x, 300);
  f.checkDisposed();
});

test('邻页仅接受同页轻点，拖远返回、长按、取消和跨页释放均不翻页', t => {
  const f = sceneFixture(t, 600);
  f.update(3);
  const { scene, loupe } = f;
  scene.pointerDown(1, 0, 560, 160);
  assert.equal(loupe.active, false);
  scene.pointerMove(1, 550, 160);
  assert.equal(scene.pointerUp(1, 560, 160), undefined);
  scene.pointerDown(1, 0, 560, 160);
  f.advance(500);
  assert.equal(scene.pointerUp(1, 560, 160), undefined);
  scene.pointerDown(1, 0, 560, 160);
  assert.equal(scene.pointerUp(1, 300, 160), undefined);
  scene.pointerDown(1, 0, 560, 160);
  scene.pointerCancel(1);
  assert.equal(scene.pointerUp(1, 560, 160), undefined);
  scene.pointerDown(1, 0, 560, 160);
  assert.equal(scene.pointerUp(1, 562, 161), 4);
  assert.equal(f.capture(), null);
  f.checkDisposed();
});

test('放大镜按设备像素从打印坐标重绘，横纵向及两种预览模式均对准指针', t => {
  const f = sceneFixture(t, 600, 2);
  const { scene, loupe, transforms } = f;
  const marks = { FoldLine: true, CropMarks: true, CropStyle: 'border' as const, BorderWidthPt: .4 };
  for (const landscape of [false, true]) {
    const w = landscape ? 297 : 210, h = landscape ? 210 : 297;
    if (landscape) f.resize(350);
    f.update(3, { ...marks, Landscape: landscape });
    if (landscape) {
      scene.pointerDown(1, 0, 175, 155);
      assert.equal(loupe.active, false);
      f.advance(620);
    }
    const box = sheetGeometry(f.canvas.clientWidth, f.canvas.clientHeight, w, h, 9);
    function point(u: number, v: number) {
      return [(box.viewWidth - box.width) / 2 + box.width * u, (box.viewHeight - box.height) / 2 + box.height * v] as const;
    }
    function check(u: number, v: number) {
      const [a, b, c, d, e, g] = transforms.at(-1)!;
      assert.deepEqual([b, c], [0, 0]);
      assert.ok(Math.abs(a * pt(w) - 6 * box.width) < 1e-8);
      assert.ok(Math.abs(d * pt(h) - 6 * box.height) < 1e-8);
      assert.ok(Math.abs(a * pt(w * u) + e - loupe.width / 2) < 1e-8);
      assert.ok(Math.abs(d * pt(h * v) + g - loupe.height / 2) < 1e-8);
    }
    scene.pointerDown(1, 2, ...point(.2, .7));
    assert.equal(loupe.active, false);
    scene.pointerDown(1, 0, ...point(.2, .7));
    assert.equal(f.capture(), 1);
    assert.equal(loupe.active, true);
    assert.deepEqual([loupe.width, loupe.height], [320, 320]);
    assert.deepEqual(f.strokes.slice(-5), Array(5).fill(.4));
    check(.2, .7);
    scene.pointerMove(1, ...point(.8, .3));
    f.advance(16);
    check(.8, .3);
    assert.equal(scene.pointerUp(1, ...point(.8, .3)), undefined);
    assert.equal(loupe.active, false);
    scene.pointerDown(1, 0, ...point(.5, .5));
    scene.pointerCancel(1);
    assert.equal(loupe.active, false);
    scene.pointerDown(1, 0, ...point(.5, .5));
    f.update(4, { ...marks, Landscape: landscape });
    assert.equal(loupe.active, false);
    assert.equal(f.capture(), null);
    scene.pointerDown(1, 0, ...point(.5, .5));
    assert.equal(loupe.active, false);
    f.advance(260);
  }
  f.checkDisposed();
});
