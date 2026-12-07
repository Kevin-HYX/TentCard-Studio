import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement, createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StudioSidebar } from '../../src/components/studio/StudioSidebar';
import { StudioStage } from '../../src/components/studio/StudioStage';
import { newCard, newProject, newWorkspace } from '../../src/lib/domain/model';
import { listWindow, revealListRow } from '../../src/lib/state/virtual-list';
import { createLayoutReader } from '../../src/lib/layout/layout';
import { COPY } from '../../src/config/copy';

const project = newProject('大名单');
project.Cards = Array.from({ length: 5000 }, (_, i) => newCard(`台卡 ${i + 1}`, 'secondary'));
const filtered = project.Cards.map((card, index) => ({ card, index }));
const unused = () => assert.fail('渲染首帧不应触发操作或同步排版');

test('5000 张双模式侧栏只挂载初始窗口，精简模式不读取排版', () => {
  for (const mode of ["thumbnail", "compact"] as const) {
    let reads = 0;
    const html = renderToStaticMarkup(createElement(StudioSidebar, {
      project, currentIndex: 0, selected: project.Cards[0], filtered, workspace: { ...newWorkspace('项目'), SidebarMode: mode }, layouts: [],
      readLayout: () => { reads++; return { fits: true, mainSize: 30, englishSize: 15, lines: [], issues: [] }; },
      changeWorkspace: unused, pick: unused, add: unused, show: unused,
    }));
    const count = html.match(/data-card-id=/g)!.length;
    assert.ok(count > 0 && count < 40);
    assert.match(html, /5000 \* var\(--card-row-height\)/);
    assert.ok(html.includes(`data-card-id="${project.Cards[0].Id}" aria-current="true"`));
    assert.ok(html.includes(COPY.studio.compactMode));
    assert.equal(reads, mode === "thumbnail" ? count : 0);
    if (mode === "compact") assert.doesNotMatch(html, /<canvas|list-thumbnail|secondary/);
    else assert.equal(html.match(/<canvas/g)!.length, count);
  }
});

test('5000 张双模式虚拟窗口连续覆盖，每个选中索引均可从首尾一步定位', t => {
  const height = 720, count = 5000;
  for (const row of [76, 36]) {
    let maximum = 0;
    const lastTop = count * row - height;
    for (let i = 0; i < count; i++) {
      for (const origin of [0, lastTop]) {
        const top = revealListRow(i, row, height, origin);
        const { start, end } = listWindow(count, row, height, top);
        assert.ok(top <= i * row && (i + 1) * row <= top + height);
        assert.ok(start >= 0 && start <= i && i < end && end <= count);
        maximum = Math.max(maximum, end - start);
      }
    }
    for (let top = 0; top <= lastTop; top++) {
      const { start, end } = listWindow(count, row, height, top);
      assert.equal(start, Math.max(0, Math.floor(top / row) - 4));
      assert.equal(end, Math.min(count, Math.ceil((top + height) / row) + 4));
      maximum = Math.max(maximum, end - start);
    }
    assert.deepEqual(listWindow(0, row, height, 1000), { start: 0, end: 0 });
    assert.deepEqual(listWindow(3, row, height, 1000), { start: 0, end: 3 });
    assert.equal(listWindow(count, row, height, 0).start, 0);
    assert.equal(listWindow(count, row, height, lastTop).end, count);
    assert.ok(maximum <= 40);
    t.diagnostic(`row=${row}px, viewport=${height}px, max mounted=${maximum}, total height=${count * row}px`);
  }
});

test('5000 张中单卡编辑保留其余 4999 项，批量替换交回分片排版', t => {
  let measurements = 0;
  const read = createLayoutReader(project.Spec, (text, f) => {
    measurements++;
    return { width: text.length * f.size * 0.5, left: 0, right: 0, ascent: f.size * 0.8, descent: f.size * 0.2 };
  });
  const cards = project.Cards;
  assert.deepEqual(read.readBatch(cards), []);
  assert.equal(measurements, 0);
  const prefix = cards.slice(0, 100).map(read);
  const duringLayout = cards.slice();
  duringLayout[50] = { ...cards[50], Name: "更新" };
  const partial = read.readBatch(duringLayout);
  assert.equal(partial.length, prefix.length);
  assert.notEqual(partial[50], prefix[50]);
  assert.equal(partial[99], prefix[99]);
  const previous = cards.map(read);
  const samples: number[] = [];
  const middle = 2500;
  const edit = cards.slice();
  for (let i = 0; i < 31; i++) {
    edit[middle] = { ...cards[middle], Name: String(i) };
    const start = performance.now();
    const next = read.readBatch(edit)!;
    samples.push(performance.now() - start);
    assert.equal(next.length, cards.length);
    assert.notEqual(next[middle], previous[middle]);
    for (let j = 0; j < next.length; j++) if (j !== middle) assert.equal(next[j], previous[j]);
  }
  const before = measurements;
  assert.deepEqual(read.readBatch([cards[4999], cards[0]]), [previous[4999], previous[0]]);
  assert.equal(read.readBatch([...edit.slice(1), newCard('新增')]).length, cards.length);
  const afterAdd = measurements;
  assert.ok(afterAdd > before);
  assert.deepEqual(read.readBatch(cards.map(card => ({ ...card }))), []);
  assert.equal(measurements, afterAdd);
  samples.sort((a, b) => a - b);
  t.diagnostic(`5000 cards / 1 edit: median ${samples[15].toFixed(3)} ms, p95 ${samples[29].toFixed(3)} ms (31 runs)`);
});

test('5000 张冷缓存网格的首帧展示分页与更新状态，不同步计算整页', () => {
  const html = renderToStaticMarkup(createElement(StudioStage, {
    project, filtered, workspace: { ...newWorkspace('项目'), Grid: true }, selected: project.Cards[0],
    layouts: [], showLayoutProgress: false, currentIndex: 0, readLayout: unused, gridPage: 0, gridRef: createRef(), mainMotionRef: createRef(),
    changeWorkspace: unused, pick: unused, add: unused, reflow: unused, openSpec: unused, importCards: unused, setGridPage: unused,
  }));
  assert.equal(html.match(/data-card-id=/g)?.length, 120);
  assert.ok(html.includes(COPY.studio.filterUpdating(COPY.studio.needsReview)));
  assert.ok(html.includes('aria-label="' + COPY.studio.cardFilter + '"'));
  assert.doesNotMatch(html, /<canvas/);
});

test("有卡但搜索无匹配时显示清除搜索，空项目不显示", () => {
  const workspace = { ...newWorkspace("p"), Search: "absent" };
  for (const data of [project, { ...project, Cards: [] }]) {
    const html = renderToStaticMarkup(createElement(StudioSidebar, {
      project: data, workspace, filtered: [], currentIndex: data.Cards.length ? 0 : -1,
      selected: data.Cards[0], layouts: [], readLayout: unused,
      changeWorkspace: unused, pick: unused, add: unused, show: unused,
    }));
    assert.equal(html.includes(COPY.studio.noMatches), !!data.Cards.length);
    assert.equal(html.includes(COPY.studio.clearSearch), !!data.Cards.length);
  }
});
