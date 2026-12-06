import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyProjects } from "../../src/components/common/EmptyState";
import { COPY, getCopy, type Locale } from "../../src/config/copy";
import { defaultSpec, newCard } from "../../src/lib/domain/model";
import { calculate, pt, width, type Measure } from "../../src/lib/layout/layout";
import { canvasSetup, drawCard } from "../../src/lib/layout/render";
import { playWelcomeDemo, staticWelcomeFrame, welcomeCue, welcomeDuration, welcomeSpec, type WelcomeFrame } from "../../src/lib/scene/welcome-demo";
import { attachWelcomeOrbit } from "../../src/lib/scene/welcome-orbit";
import { prepareWelcomeEdit } from "../../src/lib/scene/welcome-caret";

const { brand, extended, multiline, margins, alignment, preview, privacy } = COPY.empty.demo;
const measure: Measure = (value, font) => ({
  width: Array.from(value).reduce((sum, char) => sum + font.size * (char.charCodeAt(0) > 255 ? 1 : .55), 0),
  left: 0, right: 0, ascent: font.size * .88, descent: font.size * .23,
});
const record = newCard();
function layout(frame: WelcomeFrame) {
  const spec = welcomeSpec(frame.margin, frame.center);
  return calculate({ ...record, Name: frame.name, English: frame.english }, spec, measure);
}
function sampleCycle(locale: Locale = "zh") {
  const samples = [];
  for (let time = 0; time < welcomeDuration(locale);) {
    const { frame, next } = welcomeCue(time, locale);
    samples.push({ time, frame });
    time += next === "paint" ? 16 : next;
  }
  return samples;
}
const cycle = sampleCycle();

for (const locale of ["zh", "en"] as const) test(`${locale} 第二幕主次行的断点、回车和光标位置连续`, () => {
  const multiline = getCopy(locale).empty.demo.multiline;
  const cycle = sampleCycle(locale);
  const { stages, caretAt } = prepareWelcomeEdit(record, measure, locale);
  const cn = multiline.name.split("\n"), en = multiline.english.split("\n");
  const [single, chinese, both] = stages.map(s => s.layout.lines);
  assert.deepEqual(single.map(l => l.text), [cn.join(locale === "en" ? " " : ""), en.join(locale === "en" ? "" : " ")]);
  assert.deepEqual(chinese.map(l => l.text), [...cn, en.join(locale === "en" ? "" : " ")]);
  assert.deepEqual(both.map(l => l.text), [...cn, ...en]);
  const start = cycle.find(s => s.frame.breakStage === 0 && s.frame.caret === 0)!.time;
  const at = (ms: number) => welcomeCue(start + ms, locale).frame;
  const pos = (ms: number) => caretAt(at(ms).caret!);
  const spec = stages[0].spec;
  function checkAnchor(ms: number, line: typeof single[number], prefix: string) {
    const font = { family: line.font, bold: line.bold, size: line.size };
    const glyphWidth = Array.from(prefix).reduce((x,c) => x + measure(c,font).width + line.spacing, 0);
    const metrics = measure("国Hg", font);
    assert.ok(Math.abs(pos(ms).x - (line.x + glyphWidth) * 100 / pt(spec.WidthMm)) < 1e-8);
    assert.ok(Math.abs(pos(ms).y - (line.baseline - metrics.ascent) * 100 / pt(spec.HeightMm)) < 1e-8);
    assert.ok(Math.abs(pos(ms).height - (metrics.ascent + metrics.descent) * 100 / pt(spec.HeightMm)) < 1e-8);
  }
  checkAnchor(0, single[1], single[1].text);
  checkAnchor(449, single[1], single[1].text);
  checkAnchor(950, single[0], cn[0]);
  const cnEnter = 450 + 500 + 180;
  assert.equal(at(cnEnter - 1).name, cn.join(locale === "en" ? " " : ""));
  assert.equal(at(cnEnter).name, multiline.name);
  assert.deepEqual(pos(cnEnter), pos(cnEnter - 1));
  checkAnchor(cnEnter + 260, chinese[1], "");
  const enEnter = cnEnter + 260 + 500 + 180;
  checkAnchor(enEnter - 1, chinese[2], en[0]);
  assert.equal(at(enEnter - 1).english, en.join(locale === "en" ? "" : " "));
  assert.equal(at(enEnter).english, multiline.english);
  assert.deepEqual(pos(enEnter), pos(enEnter - 1));
  checkAnchor(enEnter + 160, both[3], "");
  for (const t of [450, cnEnter + 260]) {
    const a = pos(t), b = pos(t + 500);
    for (const step of [1, 50, 150, 250, 375, 499]) {
      const u = step / 500, eased = u * u * (3 - 2 * u);
      for (const axis of ["x","y","height"] as const) {
        assert.ok(Math.abs(pos(t + step)[axis] - (a[axis] + (b[axis] - a[axis]) * eased)) < 1e-8);
      }
      assert.equal(welcomeCue(start + t + step, locale).next, "paint");
    }
  }
  assert.equal(pos(enEnter + 1599).opacity, 1);
  assert.equal(pos(enEnter + 1680).opacity, .5);
  assert.equal(at(enEnter + 1760).caret, null);
  assert.ok(cycle.filter(s => s.frame.guide).every(s => s.frame.caret === null));
});

test("六幕按顺序逐字续写、显式回车、退格清空，再回到开场", () => {
  assert.equal(welcomeDuration(), 32673);
  const scripts = [brand, extended, multiline, margins, alignment, preview, privacy];
  assert.deepEqual(scripts.map(s => [s.name, s.english]), [
    ["台卡工坊","TentCard Studio"], ["台卡工坊，再长的名称也能自动排好","TentCard Studio — even long names fit cleanly"],
    ["中英双语\n支持自由换行","Bilingual Text\nNatural Line Breaks"], ["边距收放自如","Smart Safe Margins"],
    ["垂直随心定位","Exact Vertical Alignment"], ["3D 仿真预览","Live 3D Preview"],
    ["数据不上云\n好用又省心","100% Local\nPrivate & Worry-Free"],
  ]);
  const starts = scripts.map(s => cycle.findIndex(({ frame }) => frame.name === s.name && frame.english === s.english));
  starts.forEach((index, i) => assert.ok(index >= 0 && (i === 0 || index > starts[i - 1])));
  for (const { frame } of cycle.slice(starts[0], starts[1])) {
    assert.ok(frame.name.startsWith(brand.name) && frame.english.startsWith(brand.english));
  }
  for (let i = 1; i < cycle.length; i++) {
    const prev = cycle[i - 1].frame, curr = cycle[i].frame;
    assert.ok(Math.abs(curr.name.length - prev.name.length) + Math.abs(curr.english.length - prev.english.length) <= 1);
  }
  for (let i = 1; i < starts.length; i++) {
    const end = i + 1 < starts.length ? starts[i + 1] : cycle.length;
    assert.ok(cycle.slice(starts[i], end).some(({frame}) => frame.name === "" && frame.english === ""));
  }
  for (const [index, hold] of [[0,1200], [1,1600]]) {
    const { time, frame } = cycle[starts[index]];
    assert.deepEqual(welcomeCue(time + hold - 1).frame, frame);
  }
  const lastAct = cycle[starts.at(-1)!];
  assert.equal(welcomeCue(lastAct.time).next, 1800);
  assert.deepEqual(welcomeCue(lastAct.time + 1799).frame, lastAct.frame);
  assert.equal(welcomeCue(lastAct.time + 1811).frame.english, privacy.english.slice(0, -1));
  assert.equal(lastAct.frame.margin, 20);
  assert.equal(lastAct.frame.demoYaw, 0);
  assert.ok(layout(lastAct.frame).fits);
  assert.deepEqual(welcomeCue(welcomeDuration()), welcomeCue(0));
  const short = layout(staticWelcomeFrame()), long = layout(cycle[starts[1]].frame);
  assert.equal(short.mainSize, defaultSpec().MaxFontPt);
  assert.ok(long.fits && long.mainSize < short.mainSize);
  assert.deepEqual(layout(cycle[starts[2]].frame).lines.map(l => l.text), [
    ...multiline.name.split("\n"), ...multiline.english.split("\n"),
  ]);
});

test("第五幕打完双语后向左、向右并回位，停驻后再退格", () => {
  const start = cycle.find(s => s.frame.english === preview.english)!.time;
  const cue = (ms: number) => welcomeCue(start + ms);
  let time = 0;
  function hold(duration: number, angle: number) {
    assert.equal(cue(time).next, duration);
    assert.equal(cue(time).frame.demoYaw, angle);
    assert.equal(cue(time + duration - 1).frame.demoYaw, angle);
    time += duration;
  }
  function turn(duration: number, from: number, to: number) {
    for (const t of [0, .25, .5, .75]) {
      const { frame, next } = cue(time + t * duration);
      assert.equal(next, "paint");
      assert.equal(frame.demoYaw, from + (to - from) * t * t * (3 - 2 * t));
      assert.deepEqual([frame.name, frame.english], [preview.name, preview.english]);
    }
    time += duration;
  }
  hold(260, 0);
  turn(680, 0, -34);
  hold(260, -34);
  turn(920, -34, 42);
  hold(260, 42);
  turn(680, 42, 0);
  hold(600, 0);
  assert.equal(cue(time + 11).frame.english, preview.english.slice(0, -1));
  assert.ok(cycle.every(({ frame }) => frame.english === preview.english || frame.demoYaw === 0));
});

for (const guide of ["margins", "axis"] as const) {
  test(`${guide === "margins" ? "边距" : "中轴"}线先显现、移动停驻、回位后淡出，文字实时重排`, () => {
    const start = cycle.find(({ frame }) => frame.guide === guide)!.time;
    const field = guide === "margins" ? "margin" : "center";
    const [origin, target, pause] = guide === "margins" ? [20, 34, 450] : [50, 36, 500];
    const at = (offset: number) => welcomeCue(start + offset).frame;
    assert.equal(at(-1).guide, null);
    assert.equal(at(0).guide, guide);
    assert.equal(at(379)[field], origin);
    assert.equal(at(380 + 320)[field], (origin + target) / 2);
    assert.equal(at(1020)[field], target);
    assert.equal(at(1020 + pause - 1)[field], target);
    assert.equal(at(1020 + pause + 320)[field], (origin + target) / 2);
    const restored = 1020 + pause + 640;
    assert.deepEqual(at(restored), at(0));
    assert.equal(at(restored + 219).guide, guide);
    assert.equal(at(restored + 220).guide, null);
    assert.equal(at(restored + 380).name, at(0).name);
    const original = layout(at(0)), moved = layout(at(1020));
    assert.deepEqual(layout(at(restored)), original);
    if (guide === "margins") {
      assert.notDeepEqual(moved.lines.map(l => [l.text, l.size]), original.lines.map(l => [l.text, l.size]));
      for (const { frame } of cycle.filter(s => s.frame.guide === guide)) {
        const result = layout(frame);
        assert.ok(result.fits);
        for (const line of result.lines) {
          const renderedWidth = width(line.text, { family: line.font, bold: line.bold, size: line.size }, line.spacing, measure);
          assert.ok(line.x >= pt(frame.margin) - .1 && line.x + renderedWidth <= pt(200 - frame.margin) + .1);
        }
      }
    } else {
      assert.ok(moved.lines[0].baseline < original.lines[0].baseline);
      assert.ok(moved.lines.at(-1)!.baseline < original.lines.at(-1)!.baseline);
    }
  });
}

test("演示采用 200 × 120 mm，空字帧绘出 1200 × 720 白纸，项目默认规格独立", () => {
  const empty = layout(welcomeCue(0).frame);
  assert.deepEqual(empty.lines, []);
  const fills: unknown[][] = [];
  const ctx = { fillStyle: "", setTransform() {}, scale() {}, fillRect(...rect: number[]) { fills.push([this.fillStyle, ...rect]); } };
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  const spec = welcomeSpec(20, 50);
  assert.deepEqual([spec.HorizontalMarginMm, spec.TopMarginMm, spec.BottomMarginMm], [20,12,12]);
  assert.deepEqual([spec.WidthMm, spec.HeightMm], [200, 120]);
  assert.deepEqual([defaultSpec().WidthMm, defaultSpec().HeightMm], [150, 100]);
  drawCard(canvasSetup(canvas, pt(spec.WidthMm), pt(spec.HeightMm), 1200), spec, empty, false);
  assert.deepEqual(fills, [["#fff",0,0,1200,720]]);
});

test("减少动态效果以真实预览静态呈现完整品牌，不附加可见说明或参数", () => {
  assert.deepEqual(staticWelcomeFrame(), { ...brand, margin: 20, center: 50, guide: null, breakStage: null, caret: null, demoYaw: 0 });
  assert.deepEqual(layout(staticWelcomeFrame()).lines.map(l => l.text), [brand.name, brand.english]);
  const html = renderToStaticMarkup(createElement(EmptyProjects, {
    createProject() {}, openProject() {}, openAbout() {}, finishEntry() {}, entering: false, busy: false,
    reducedMotion: true, measure, stageRef: { current: null },
  }));
  assert.equal(html.match(/<canvas\b/g)?.length, 2);
  assert.equal(html.match(/class="welcome-inside"|class="welcome-paper welcome-inside"/g)?.length, 2);
  assert.equal(html.match(/class="welcome-demo-guides"/g)?.length, 2);
  assert.ok(!html.includes('data-visible="true"'));
  assert.deepEqual(html.match(/(?<=>)[^<>]+(?=<)/g), [
    COPY.app.title, COPY.about.button, COPY.locale.switchLabel, COPY.empty.welcome, COPY.empty.welcomeHint, COPY.project.newProject, COPY.empty.openProject,
  ]);
});

test("持续拖拽到背面、复位及释放期间，打字与辅助线沿同一时钟继续", (t) => {
  let now = 0, sequence = 0;
  const pending = new Map<number, { time: number; run: () => void }>();
  function schedule(run: () => void, delay: number) {
    pending.set(++sequence, { time: now + delay, run });
    return sequence;
  }
  function advance(end: number) {
    while (pending.size) {
      const [id, task] = [...pending].sort((a, b) => a[1].time - b[1].time)[0];
      if (task.time > end) break;
      now = task.time;
      pending.delete(id);
      task.run();
    }
    now = end;
  }
  t.mock.method(performance, "now", () => now);
  Object.assign(globalThis, {
    window: { setTimeout: schedule, clearTimeout: (id: number) => pending.delete(id) },
    requestAnimationFrame: (fn: FrameRequestCallback) => schedule(() => fn(now), 16),
    cancelAnimationFrame: (id: number) => pending.delete(id),
  });
  t.after(() => {
    for (const key of ["window", "requestAnimationFrame", "cancelAnimationFrame"]) Reflect.deleteProperty(globalThis, key);
  });
  const angles = new Map<string,string>();
  let captured: number | null = null;
  const viewport = Object.assign(new EventTarget(), {
    dataset: {} as { dragging?: string },
    style: { setProperty: (key: string, value: string) => angles.set(key, value) },
    setPointerCapture(id: number) { captured = id; },
    releasePointerCapture() { captured = null; },
    hasPointerCapture(id: number) { return captured === id; },
  });
  const pointer = (type: string, x: number, y: number, button = 0) => viewport.dispatchEvent(
    Object.assign(new Event(type), { pointerId: 1, clientX: x, clientY: y, button })
  );
  const motion = { matches: false };
  const orbit = attachWelcomeOrbit(viewport as unknown as HTMLElement, motion);
  let visible = welcomeCue(0).frame;
  const stop = playWelcomeDemo(frame => {
    assert.deepEqual(frame, welcomeCue(now).frame);
    orbit.setDemoYaw(frame.demoYaw);
    visible = frame;
  });
  pointer("pointermove", 100, 125);
  pointer("pointerdown", 0, 0, 2);
  assert.equal(captured, null);
  assert.equal(angles.get("--welcome-yaw"), "-28deg");
  pointer("pointerdown", 0, 0);
  pointer("pointermove", 0, 300);
  assert.equal(angles.get("--welcome-yaw"), "-28deg");
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  pointer("pointermove", 400, 300);
  assert.equal(angles.get("--welcome-yaw"), "152deg");
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  pointer("pointermove", 400, -300);
  assert.equal(angles.get("--welcome-yaw"), "152deg");
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  advance(200);
  assert.equal(visible.name, brand.name.slice(0, 2));
  pointer("pointermove", 1200, -100);
  assert.equal(angles.get("--welcome-yaw"), "152deg");
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  const moving = cycle.find(s => s.frame.guide === "margins" && s.frame.margin > 24)!.time;
  advance(moving);
  assert.equal(visible.guide, "margins");
  assert.ok(visible.margin > 20 && visible.margin < 34);
  assert.equal(captured, 1);
  pointer("pointerup", 1200, -100);
  viewport.dispatchEvent(new Event("dblclick"));
  advance(moving + 130);
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  assert.notEqual(angles.get("--welcome-yaw"), "152deg");
  assert.notEqual(angles.get("--welcome-yaw"), "-28deg");
  advance(moving + 280);
  assert.equal(angles.get("--welcome-yaw"), "-28deg");
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  const previewStart = cycle.find(s => s.frame.english === preview.english)!.time;
  advance(previewStart + 1000);
  assert.equal(angles.get("--welcome-demo-yaw"), "-34deg");
  pointer("pointerdown", 0, 0);
  pointer("pointermove", 0, -400);
  advance(previewStart + 2140);
  assert.equal(visible.demoYaw, 42);
  assert.equal(angles.get("--welcome-demo-yaw"), "-34deg");
  assert.equal(angles.get("--welcome-yaw"), "-28deg");
  assert.equal(angles.get("--welcome-pitch"), "-15deg");
  pointer("pointermove", 100, -400);
  pointer("pointerup", 100, -400);
  assert.equal(angles.get("--welcome-yaw"), "17deg");
  assert.equal(angles.get("--welcome-demo-yaw"), "-34deg");
  advance(previewStart + 2250);
  const resuming = parseFloat(angles.get("--welcome-demo-yaw")!);
  assert.ok(resuming > -34 && resuming < 42);
  advance(previewStart + 2370);
  assert.equal(angles.get("--welcome-demo-yaw"), "42deg");
  assert.equal(angles.get("--welcome-yaw"), "17deg");
  stop();
  motion.matches = true;
  orbit.setDemoYaw(0);
  assert.equal(angles.get("--welcome-demo-yaw"), "0deg");
  viewport.dispatchEvent(new Event("dblclick"));
  pointer("pointerdown", 0, 0);
  pointer("pointermove", 100, 10);
  assert.equal(angles.get("--welcome-yaw"), "17deg");
  viewport.dispatchEvent(new Event("dblclick"));
  assert.equal(angles.get("--welcome-yaw"), "-28deg");
  assert.equal(pending.size, 0);
  pointer("pointerdown", 0, 0);
  pointer("pointermove", 200, 0);
  orbit.dispose();
  pointer("pointermove", 500, 100);
  assert.equal(captured, null);
  assert.equal(viewport.dataset.dragging, undefined);
  assert.equal(angles.get("--welcome-yaw"), "62deg");
});

test("英文欢迎页按主英副中顺序走完六幕，第五幕回位后再进入隐私说明", () => {
  const script = getCopy("en").empty.demo;
  const cycle = sampleCycle("en");
  assert.equal(welcomeDuration("en"), 39209);
  let previous = -1;
  for (const key of ["brand", "extended", "multiline", "margins", "alignment", "preview", "privacy"] as const) {
    const text = script[key];
    assert.equal(text.name, getCopy("zh").empty.demo[key].english);
    assert.equal(text.english, getCopy("zh").empty.demo[key].name);
    const start = cycle.findIndex(s => s.frame.name === text.name && s.frame.english === text.english);
    assert.ok(start > previous);
    previous = start;
    if (key === "preview") {
      const angles = [0, 940, 2120, 3060].map(ms => welcomeCue(cycle[start].time + ms, "en").frame.demoYaw);
      assert.deepEqual(angles, [0, -34, 42, 0]);
    }
  }
  assert.equal(welcomeCue(cycle[previous].time, "en").next, 1800);
  assert.deepEqual(welcomeCue(welcomeDuration("en"), "en"), welcomeCue(0, "en"));
});
