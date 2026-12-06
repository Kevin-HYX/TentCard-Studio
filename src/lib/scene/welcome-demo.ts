import { getCopy, getLocale, type Locale } from "@/config/copy";
import { defaultSpec } from "@/lib/domain/model";

type Lettering = { name: string; english: string };
type Guide = "margins" | "axis";
export type WelcomeFrame = Lettering & {
  margin: number; center: number; guide: Guide | null; demoYaw: number;
  breakStage: 0 | 1 | 2 | null; caret: number | null;
};
type Segment = { start: number; end: number; from: WelcomeFrame; to: WelcomeFrame };

const defaults = { ...defaultSpec(), HorizontalMarginMm: 20, TopMarginMm: 12, BottomMarginMm: 12 };
export function unbrokenText(locale = getLocale()) {
  const text = getCopy(locale).empty.demo.multiline;
  return { name: text.name.replace("\n", locale === "en" ? " " : ""),
    english: text.english.replace("\n", locale === "en" ? "" : " ") };
}
export const caretStops = { tail: 0, primaryBreak: 1, primaryStart: 2, secondaryBreak: 3, secondaryStart: 4, faded: 5 } as const;
export function welcomeSpec(margin: number, center: number) {
  return { ...defaults, WidthMm: 200, HeightMm: 120, HorizontalMarginMm: margin,
    VerticalAlignment: 3 as const, CustomCenterPercent: center };
}
function buildTimeline(locale: Locale) {
  const script = getCopy(locale).empty.demo;
  const still: WelcomeFrame = {
    ...script.brand, margin: defaults.HorizontalMarginMm, center: defaults.CustomCenterPercent, guide: null,
    breakStage: null, caret: null, demoYaw: 0,
  };
  const segments: Segment[] = [];
  let time = 0;
  let frame: WelcomeFrame = { ...still, name: "", english: "" };

  function hold(duration: number, to = frame) {
    segments.push({ start: time, end: time + duration, from: frame, to });
    time += duration;
    frame = to;
  }
  function typeTo(text: Lettering) {
    for (const field of ["name", "english"] as const) {
      if (field === "english") hold(130);
      for (const character of text[field].slice(frame[field].length)) {
        hold(field === "name" ? 80 : 34);
        frame = { ...frame, [field]: frame[field] + character };
      }
    }
  }
  function erase() {
    for (const field of ["english", "name"] as const) {
      while (frame[field].length) {
        hold(field === "english" ? 11 : 24);
        frame = { ...frame, [field]: frame[field].slice(0, -1) };
      }
    }
    hold(100);
  }
  function moveGuide(guide: Guide) {
    hold(240);
    frame = { ...frame, guide };
    hold(160 + 220); // 淡入后在起点停留。
    const origin = frame;
    const target = guide === "margins" ? { ...frame, margin: 34 } : { ...frame, center: 36 };
    hold(640, target);
    hold(guide === "margins" ? 450 : 500);
    hold(640, origin);
    hold(220);
    frame = { ...frame, guide: null };
    hold(160 + 100); // 淡出后再退格。
  }

  typeTo(script.brand);
  hold(1200);
  typeTo(script.extended);
  hold(1600);
  erase();
  frame = { ...frame, breakStage: 0 };
  typeTo(unbrokenText(locale));
  frame = { ...frame, caret: caretStops.tail };
  hold(450);
  hold(500, { ...frame, caret: caretStops.primaryBreak });
  hold(180);
  frame = { ...frame, name: script.multiline.name, breakStage: 1 };
  hold(160, { ...frame, caret: caretStops.primaryStart });
  hold(100);
  hold(500, { ...frame, caret: caretStops.secondaryBreak });
  hold(180);
  frame = { ...frame, english: script.multiline.english, breakStage: 2 };
  hold(160, { ...frame, caret: caretStops.secondaryStart });
  hold(1440);
  hold(160, { ...frame, caret: caretStops.faded });
  frame = { ...frame, caret: null };
  erase();
  frame = { ...frame, breakStage: null };
  typeTo(script.margins);
  moveGuide("margins");
  erase();
  typeTo(script.alignment);
  moveGuide("axis");
  erase();
  typeTo(script.preview);
  hold(260);
  hold(680, { ...frame, demoYaw: -34 });
  hold(260);
  hold(920, { ...frame, demoYaw: 42 });
  hold(260);
  hold(680, { ...frame, demoYaw: 0 });
  hold(600);
  erase();
  typeTo(script.privacy);
  hold(1800);
  erase();
  return { segments, duration: time, still };
}

const timelines = { zh: buildTimeline("zh"), en: buildTimeline("en") };
export const welcomeDuration = (locale = getLocale()) => timelines[locale].duration;
export const staticWelcomeFrame = (locale = getLocale()) => timelines[locale].still;

// 静止段等待下一次变化，连续运动段按动画帧插值。
export function welcomeCue(elapsed: number, locale = getLocale()): { frame: WelcomeFrame; next: number | "paint" } {
  const timeline = timelines[locale];
  const time = elapsed % timeline.duration;
  const { start, end, from, to } = timeline.segments.find(segment => time < segment.end)!;
  if (from === to) return { frame: from, next: end - time };
  const t = (time - start) / (end - start);
  const eased = t * t * (3 - 2 * t);
  return { frame: {
    ...from, margin: from.margin + (to.margin - from.margin) * eased,
    center: from.center + (to.center - from.center) * eased,
    demoYaw: from.demoYaw + (to.demoYaw - from.demoYaw) * eased,
    caret: from.caret === null ? null : from.caret + (to.caret! - from.caret) * eased,
  }, next: "paint" };
}

export function playWelcomeDemo(display: (frame: WelcomeFrame) => void, locale = getLocale()) {
  const start = performance.now();
  let timer = 0, animation = 0;
  function update() {
    const { frame, next } = welcomeCue(performance.now() - start, locale);
    display(frame);
    if (next === "paint") animation = requestAnimationFrame(update);
    else timer = window.setTimeout(update, Math.ceil(next));
  }
  update();
  return () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(animation);
  };
}
