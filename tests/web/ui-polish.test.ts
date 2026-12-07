import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement, type KeyboardEvent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Toast } from "../../src/components/common/Toast";
import { COPY, getCopy, setLocale } from "../../src/config/copy";
import { submitNameOnEnter } from "../../src/components/common/Controls";
import { syncRowHeights } from "../../src/components/dialogs/RosterDialog";
import { specSamples, specSampleText } from "../../src/components/dialogs/SpecDialog";
import { importBlocker, matchImportHeaders } from "../../src/lib/io/import";
import { newCard } from "../../src/lib/domain/model";

test("Toast 的服务端和首次水合快照均为空，即使已有 document 也不创建 Portal", t => {
  const toast = createElement(Toast, { message: { message: "Saved", error: false }, progress: "", dismiss() {} });
  assert.equal(renderToStaticMarkup(toast), "");
  // React also uses the server snapshot during the initial hydration render.
  Object.defineProperty(globalThis, "document", {
    configurable: true, value: { get body() { assert.fail("Portal accessed before hydration"); } },
  });
  t.after(() => { Reflect.deleteProperty(globalThis, "document"); });
  assert.equal(renderToStaticMarkup(toast), "");
});

test("三处命名均仅响应一次普通 Enter，保留组合输入与带修饰键的行为", () => {
  let count = 0, prevented = 0;
  function press(patch: Record<string, unknown>) {
    submitNameOnEnter({ key: "Enter", nativeEvent: { isComposing: false }, preventDefault() { prevented++; }, ...patch } as unknown as KeyboardEvent<HTMLInputElement>, () => { count++; });
  }
  for (const modifier of ["altKey", "ctrlKey", "shiftKey", "metaKey", "repeat", "defaultPrevented"]) press({ [modifier]: true });
  press({ key: "Escape" });
  press({ nativeEvent: { isComposing: true } });
  assert.deepEqual([count, prevented], [0, 0]);
  press({});
  assert.deepEqual([count, prevented], [1, 1]);
});

test("导入自动识别新旧双语表头，追加超限给替换建议，空项目仍报原上限", t => {
  t.after(() => setLocale("zh"));
  for (const primary of [" Primary ", "PRIMARY NAME", "name", "姓名"]) {
    for (const secondary of ["英文名", "英文名称", "English Name", "secondary", "Secondary Name"])
      assert.deepEqual(matchImportHeaders([secondary, "misc", primary]), { primary: 2, secondary: 0 });
  }
  assert.deepEqual(matchImportHeaders(["primary group"]), { primary: -1, secondary: -1 });
  const result = { cards: [newCard("A"), newCard("B")], emptyRows: [], blankRows: 0 };
  for (const locale of ["en", "zh"] as const) {
    setLocale(locale);
    assert.equal(importBlocker(result, false, 4999), COPY.import.appendLimit(4999, 2));
    assert.equal(importBlocker(result, false, 0), "");
    assert.equal(importBlocker({ ...result, cards: Array(5001).fill(result.cards[0]) }, false, 0), COPY.validation.cardLimit);
  }
  assert.equal(getCopy("en").studio.reflow, "Refresh Layouts");
  assert.equal(getCopy("en").studio.reflowed, "Layouts refreshed");
});

test("名单调高行后同页保持滚动位置，换页回到表头", () => {
  const scroller = { scrollTop: 350 };
  const wrapper = { querySelector: () => scroller } as unknown as HTMLDivElement;
  const input = { style: { height: "" }, scrollHeight: 55, offsetHeight: 35, clientHeight: 33 };
  const row = { querySelectorAll: () => [input] } as unknown as HTMLTableRowElement;
  syncRowHeights(wrapper, [row]);
  assert.equal(input.style.height, "57px");
  assert.equal(scroller.scrollTop, 350);
  syncRowHeights(wrapper, [row], true);
  assert.equal(scroller.scrollTop, 0);
});

test("真实卡名恰与内置样文相同，切换界面语言仍保留真实名称及空副行", t => {
  t.after(() => setLocale("zh"));
  const defaults = specSamples();
  const real = specSamples({ Name: getCopy("zh").spec.samplePrimary, English: "" });
  setLocale("en");
  assert.deepEqual(specSampleText(defaults), { Name: "Northstar Labs", English: "Product Design" });
  assert.deepEqual(specSampleText(real), { Name: "云川科技", English: "" });
  defaults.English = { value: "Product Design", useDefault: false };
  setLocale("zh");
  assert.deepEqual(specSampleText(defaults), { Name: "云川科技", English: "Product Design" });
});
