import { test } from "node:test";
import assert from "node:assert/strict";
import { Children, createElement, createRef, Fragment, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { COPY, DEFAULT_LOCALE, LOCALE_STORAGE_KEY, MESSAGES, getCopy, getLocale, isLocale, setLocale, subscribeLocale, type Locale } from "../../src/config/copy";
import { defaultSpec, getAlignmentLabels, newCard, newWorkspace, newProject, validateSpec } from "../../src/lib/domain/model";
import { fontLabel } from "../../src/lib/font/font-options";
import { importBlocker } from "../../src/lib/io/import";
import { toggleLocale } from "../../src/lib/state/locale";
import { EmptyProjects } from "../../src/components/common/EmptyState";
import { AboutDialog } from "../../src/components/dialogs/AboutDialog";
import { Modal } from "../../src/components/common/Controls";
import { FontLibraryProvider } from "../../src/components/font/FontLibrary";
import { SpecDialog } from "../../src/components/dialogs/SpecDialog";
import { StudioStage } from "../../src/components/studio/StudioStage";
import { CardInspector } from "../../src/components/studio/CardInspector";
import { StudioHeader } from "../../src/components/studio/StudioHeader";

test("两套文案键、类型与函数参数数量一致，英文仅在明确指定处含中文", () => {
  function check(zh: unknown, en: unknown, path: string) {
    assert.equal(typeof zh, typeof en, path);
    if (typeof zh === "object" && zh && typeof en === "object" && en) {
      assert.equal(Array.isArray(zh), Array.isArray(en), path);
      assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort(), path);
      for (const key of Object.keys(zh)) check(Reflect.get(zh, key), Reflect.get(en, key), path ? path + "." + key : key);
    } else {
      if (typeof zh === "function" && typeof en === "function") assert.equal(zh.length, en.length, path);
      const value = typeof en === "function" ? en(...Array(en.length).fill(2)) : en;
      assert.equal(typeof value, "string", path);
      assert.equal(/\p{Script=Han}/u.test(String(value)), path === "locale.switchLabel" || /^empty\.demo\.\w+\.english$/.test(path), path);
    }
  }
  check(MESSAGES.zh, MESSAGES.en, "");
});

test("切换语言更新分组引用、反射、对齐选项、规格校验和导入错误", t => {
  t.after(() => setLocale(DEFAULT_LOCALE));
  const labels = COPY.validation, steps = COPY.import.steps;
  const invalidSpec = { ...defaultSpec(), WidthMm: 0 };
  for (const locale of ["en", "zh"] as const) {
    setLocale(locale);
    const catalog = getCopy(locale);
    assert.equal(getLocale(), locale);
    assert.equal(fontLabel("微软雅黑"), locale === "en" ? "Microsoft YaHei" : "微软雅黑");
    assert.equal(getCopy(), catalog);
    assert.equal(labels.center, catalog.validation.center);
    assert.deepEqual([...steps], [...catalog.import.steps]);
    assert.deepEqual(Object.keys(COPY), Object.keys(catalog));
    assert.ok("outsideBounds" in labels);
    assert.equal(Object.getOwnPropertyDescriptor(labels, "outsideBounds")?.value, catalog.validation.outsideBounds);
    assert.equal(getAlignmentLabels()[1], catalog.validation.upperGolden);
    assert.throws(() => validateSpec(invalidSpec), { message: catalog.validation.range(catalog.validation.foldedWidth, 30, 500) });
    assert.equal(importBlocker({ cards: [], emptyRows: [3], blankRows: 0 }, false, 0), catalog.import.emptyNames("3"));
  }
});

test("语言开关持久化、幂等通知及非法输入隔离", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const writes: [string, string][] = [];
  Object.defineProperty(globalThis, "localStorage", { configurable: true,
    value: { setItem: (key: string, value: string) => writes.push([key, value]) } });
  const events: Locale[] = [];
  const unsubscribe = subscribeLocale(() => events.push(getLocale()));
  t.after(() => {
    unsubscribe();
    setLocale(DEFAULT_LOCALE);
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  assert.equal(getLocale(), "zh");
  toggleLocale();
  setLocale("en");
  for (const invalid of [null, "EN", "de", 1]) {
    assert.equal(isLocale(invalid), false);
    assert.throws(() => setLocale(invalid as Locale), RangeError);
    assert.equal(getLocale(), "en");
  }
  toggleLocale();
  assert.deepEqual(writes, [[LOCALE_STORAGE_KEY, "en"], [LOCALE_STORAGE_KEY, "zh"]]);
  assert.deepEqual(events, ["en", "zh"]);
});

test("欢迎页和工作台按指定顺序显示关于与语言入口，切换仅翻译界面", t => {
  t.after(() => setLocale(DEFAULT_LOCALE));
  const entry = { Id: "p", SavedAt: "", Project: newProject("用户的项目") };
  const original = JSON.stringify(entry);
  const noop = () => {};
  for (const locale of ["zh", "en"] as const) {
    setLocale(locale);
    const c = getCopy();
    const welcome = renderToStaticMarkup(createElement(EmptyProjects, {
      createProject: noop, openProject: noop, openAbout: noop, finishEntry: noop, entering: false, busy: false, reducedMotion: true,
      measure: (text, font) => ({ width: text.length * font.size, left: 0, right: 0, ascent: font.size * .8, descent: font.size * .2 }),
      stageRef: { current: null },
    }));
    assert.ok(welcome.includes(c.empty.welcome));
    const brand = welcome.match(/<header class="welcome-brand">([\s\S]*?)<\/header>/)![1];
    assert.ok(brand.includes(c.app.title));
    const welcomeTools = brand.match(/<div class="brand-tools">([\s\S]*)<\/div>$/)![1];
    const welcomeButtons = welcomeTools.match(/<button\b[^>]*>[\s\S]*?<\/button>/g)!;
    assert.equal(welcomeButtons.length, 2);
    assert.ok(welcomeButtons[0].includes('aria-haspopup="dialog"') && welcomeButtons[0].includes("<svg"));
    assert.ok(welcomeButtons[0].endsWith(c.about.button + "</button>"));
    assert.ok(welcomeButtons[1].endsWith(c.locale.switchLabel + "</button>"));
    const header = renderToStaticMarkup(createElement(StudioHeader, {
      active: entry, entries: [entry], dialogOpen: false, projectMenu: false, setProjectMenu: noop,
      projectSearch: "", setProjectSearch: noop, activate: noop, requestDelete: noop, showName: noop,
      openFile: noop, saving: false, saveError: "", show: noop, openDownload: noop, layoutBusy: false,
    }));
    const actions = header.slice(header.indexOf('class="actions"')).replaceAll("&amp;", "&");
    assert.ok(actions.includes(locale === "zh" ? "尺寸与全局样式</button>" : "Size & Style</button>"));
    assert.ok(actions.includes('title="' + c.spec.toolbarTooltip(entry.Project.Spec.WidthMm, entry.Project.Spec.HeightMm) + '"'));
    const toggle = header.indexOf('aria-label="' + c.locale.switchAria + '"');
    const saved = header.indexOf('class="save-status"');
    const about = header.indexOf('aria-label="' + c.about.button + '"');
    assert.ok(saved >= 0 && saved < toggle && toggle < about && about < header.indexOf('class="actions"'));
    const iconButton = header.match(/<button\b[^>]*class="[^"]*about-trigger[^"]*"[^>]*>[\s\S]*?<\/button>/)![0];
    assert.ok(iconButton.includes('title="' + c.about.button + '"') && iconButton.includes("<svg"));
    assert.equal(iconButton.replace(/<[^>]+>/g, ""), "");
    assert.ok(header.includes(c.project.exportPdf) && header.includes(entry.Project.Name));
    assert.equal(JSON.stringify(entry), original);
  }
});

test("中英文规格入口区分空项目与当前台卡，弹窗标明项目作用范围", t => {
  t.after(() => setLocale(DEFAULT_LOCALE));
  const noop = () => {};
  const layout = { fits: true, mainSize: 30, englishSize: 16, lines: [], issues: [] };
  for (const locale of ["zh", "en"] as const) {
    setLocale(locale);
    const spec = { ...defaultSpec(), EnglishFont: "Georgia" };
    const project = newProject("P", spec), card = newCard("A");
    const workspace = { ...newWorkspace("P"), Grid: true };
    const stage = () => renderToStaticMarkup(createElement(StudioStage, {
      project, workspace, selected: project.Cards[0], filtered: [], readLayout: () => layout,
      currentIndex: 0, currentLayout: layout, layouts: [], mainMotionRef: createRef(), gridRef: createRef(),
      gridPage: 0, showLayoutProgress: false, setGridPage: noop, changeWorkspace: noop,
      add: noop, pick: noop, importCards: noop, reflow: noop, openSpec: noop,
    })).replaceAll("&amp;", "&");
    const empty = stage();
    const bar = empty.indexOf('class="empty-spec-bar"');
    assert.ok(bar >= 0 && bar < empty.indexOf('class="cards-empty'));
    assert.ok(empty.includes(COPY.spec.editSizeStyle));
    const mainFont = locale === "zh" ? "微软雅黑" : "Microsoft YaHei";
    assert.ok(empty.includes(COPY.spec.currentSummary(COPY.spec.dimensions(spec.Name, 150, 100), mainFont + " / Georgia")));
    assert.ok(empty.includes("<span>" + COPY.spec.currentSpec + "</span><strong>" + spec.Name + "</strong>"));
    assert.ok(empty.includes('<span class="empty-spec-meta"> · 150 × 100 mm · ' + mainFont + " / Georgia</span>"));
    project.Spec.EnglishFont = project.Spec.ChineseFont;
    assert.ok(!stage().includes(mainFont + " / " + mainFont));
    project.Cards.push(card);
    const filled = stage();
    assert.ok(filled.includes("view-toolbar") && !filled.includes("empty-spec-bar"));
    const openSpec = t.mock.fn();
    for (const selected of [card, { ...card, VerticalAlignmentOverride: 0 as const }]) {
      const inspector = CardInspector({
        selected, spec, workspace, currentLayout: layout, propertiesMotionRef: createRef(),
        changeCard: noop, changeWorkspace: noop, removeCard: noop, openSpec,
      });
      const html = renderToStaticMarkup(createElement(FontLibraryProvider, { children: inspector })).replaceAll("&amp;", "&");
      if (selected.VerticalAlignmentOverride === null) {
        assert.doesNotMatch(html, /inspector-scope-bar|restore-layout/);
        continue;
      }
      assert.match(html, /class="motion-collapse[^"]*" data-open="true"><div class="motion-collapse-clip"><div class="inspector-scope-bar">/);
      assert.ok(html.includes(COPY.spec.cardScope) && html.includes(COPY.spec.openGlobal) && html.includes("restore-layout"));
      function activateScopeLink(children: ReactNode) {
        Children.forEach(children, child => {
          if (!isValidElement<{ children?: ReactNode; onClick: () => void }>(child)) return;
          if (child.type === "button" && child.props.children === COPY.spec.openGlobal) child.props.onClick();
          else activateScopeLink(child.props.children);
        });
      }
      activateScopeLink(inspector);
      assert.equal(openSpec.mock.callCount(), 1);
    }
    // Render the editor's actual Modal slots without mounting its browser portal.
    function EditorSlots() {
      const { title, children, footer } = SpecDialog({ initial: spec, cards: project.Cards, presets: [], measure: null,
        persistenceError: "", externalError: "", savePreset: noop, deletePreset: noop, apply: noop, close: noop }).props;
      return createElement(Fragment, null, title, children, footer);
    }
    const editor = renderToStaticMarkup(createElement(FontLibraryProvider, { children: createElement(EditorSlots) })).replaceAll("&amp;", "&");
    const note = editor.indexOf(COPY.spec.scopeNote);
    assert.ok(editor.includes(COPY.spec.dialogTitle) && editor.includes(COPY.spec.apply + "</button>"));
    assert.ok(note >= 0 && note < editor.indexOf('class="spec-preset-section"'));
  }
});

test("关于弹窗在两种语言下完整呈现作者、GitHub 和校方指定的双语署名", t => {
  t.after(() => setLocale(DEFAULT_LOCALE));
  const close = () => {};
  for (const locale of ["zh", "en"] as const) {
    setLocale(locale);
    const openGuide = () => {};
    const dialog = AboutDialog({ close, openGuide });
    assert.equal(dialog.type, Modal);
    assert.equal(dialog.props.title, COPY.about.title);
    assert.equal(dialog.props.close, close);
    const [guideButton, closeButton] = dialog.props.footer.props.children;
    assert.equal(closeButton.props.onClick, close);
    assert.equal(guideButton.props.onClick, openGuide);
    assert.equal(guideButton.props.children, COPY.guide.title);
    assert.equal(COPY.guide.follow, locale==="zh" ? "边看边用" : "Follow Along");
    assert.equal(COPY.guide.expand, locale==="zh" ? "返回大窗" : "Expand");
    assert.ok(renderToStaticMarkup(dialog.props.footer).includes(COPY.app.close));
    // Render the actual content passed to the client-side Modal portal.
    const body = renderToStaticMarkup(dialog.props.children);
    assert.ok(body.includes("<dd>Kevin HY</dd>"));
    assert.ok(body.includes('<a href="https://github.com/Kevin-HYX" target="_blank" rel="noopener noreferrer">github.com/Kevin-HYX'));
    assert.ok(body.includes(locale === "zh" ? "本项目为以下赛事参赛作品" : "Submitted to"));
    for (const highlight of COPY.about.highlights) assert.ok(body.includes("<li>" + highlight + "</li>"));
    const chinese = '<div lang="zh-CN"><strong>2026 AI Vibe Coding 大赛</strong><p>主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部</p></div>';
    const english = '<div lang="en"><strong>2026 AI Vibe Coding Competition</strong>'
      + '<p>Presented by the Division of Intercultural Communication</p>'
      + '<p>School of Humanities and Social Science</p><p>The Chinese University of Hong Kong, Shenzhen</p></div>';
    assert.ok(body.includes(chinese + english));
  }
});

test("导入 Worker 按每次请求的语言返回 CSV 错误", async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "self");
  let result: { error: string } | undefined;
  const worker = {
    onmessage: undefined as ((event: { data: { name: string; data: ArrayBuffer; locale: Locale } }) => Promise<void>) | undefined,
    postMessage: (message: { error: string }) => { result = message; },
  };
  Object.defineProperty(globalThis, "self", { configurable: true, value: worker });
  t.after(() => {
    setLocale(DEFAULT_LOCALE);
    if (original) Object.defineProperty(globalThis, "self", original);
    else Reflect.deleteProperty(globalThis, "self");
  });
  await import("../../src/lib/io/import.worker");
  for (const locale of ["en", "zh"] as const) {
    await worker.onmessage!({ data: { name: "test.csv", data: new TextEncoder().encode('"unclosed').buffer, locale } });
    assert.deepEqual(result, { error: MESSAGES[locale].import.unclosedQuote });
  }
});
