import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import { COPY } from "../../src/config/copy";
import { newCard, newProject, newWorkspace, type Entry } from "../../src/lib/domain/model";
import { createStudioAutosave } from "../../src/lib/state/studio-autosave";
import { UserError } from "../../src/lib/user-error";

const project = newProject("压力测试");
project.Cards = Array.from({ length: 5000 }, (_, index) => newCard(String(index)));
const initial = { projects: [{ Id: "p", Project: project, SavedAt: "" }], presets: [project.Spec], workspace: [newWorkspace("p")] };

test("5000 张连续输入在 250 ms 内不校验、不序列化，保存只读变动区", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let reads = 0, serializations = 0;
  const writes: string[] = [], errors: string[] = [];
  const saver = createStudioAutosave(initial, async area => { writes.push(area); }, (_, error) => { if (error) errors.push(error); });
  let projects: Entry[] = [];
  for (let i = 0; i < 30; i++) {
    const cards = project.Cards.slice();
    cards[2500] = { ...cards[2500], Name: String(i) };
    const updated = { ...project, Cards: cards };
    projects = [{ ...initial.projects[0], get Project() { reads++; return updated; } }];
    Object.defineProperty(projects, "toJSON", { value() { serializations++; return [...projects]; } });
    saver.schedule({ ...initial, projects });
    t.mock.timers.tick(10);
    assert.ok(saver.dirty());
  }
  t.mock.timers.tick(239);
  await nextTurn();
  assert.deepEqual([reads, serializations, writes.length], [0, 0, 0]);
  t.mock.timers.tick(1);
  await nextTurn();
  assert.deepEqual([reads, serializations], [2, 1]);
  assert.deepEqual(writes, ["projects"]);
  assert.equal(saver.dirty(), false);
  saver.schedule({ ...initial, projects, workspace: [{ ...initial.workspace[0], Grid: true }] });
  t.mock.timers.tick(250);
  await nextTurn();
  assert.deepEqual(writes, ["projects", "workspace"]);
  assert.deepEqual([reads, serializations], [2, 1]);
  assert.deepEqual(errors, []);
});

test("防抖校验失败保留未保存状态、拒绝整批写入，修正后保存", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const states: [boolean, string][] = [], writes: string[] = [];
  const saver = createStudioAutosave(initial, async area => { writes.push(area); }, (saving, error) => states.push([saving, error]));
  const broken = { ...initial, workspace: [], presets: [{ ...project.Spec, WidthMm: 0 }] };
  saver.schedule(broken);
  t.mock.timers.tick(250);
  await nextTurn();
  assert.deepEqual(writes, []);
  assert.deepEqual(states.at(-1), [false, COPY.storage.unsaved(COPY.validation.range(COPY.validation.foldedWidth, 30, 500))]);
  assert.ok(saver.dirty());
  const validationError = states.at(-1)![1];
  saver.schedule({ ...broken, presets: initial.presets });
  assert.deepEqual(states.at(-1), [true, validationError]);
  t.mock.timers.tick(250);
  await nextTurn();
  assert.deepEqual(writes, ["workspace"]);
  assert.equal(saver.dirty(), false);
});

test("有写入在途时撤回至已保存引用，旧事务结束后仍写回最终值", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const writes: string[] = [];
  let release!: () => void;
  const saver = createStudioAutosave(initial, async (_, json) => {
    writes.push(json);
    if (writes.length === 1) await new Promise<void>(resolve => { release = resolve; });
  }, () => {});
  saver.schedule({ ...initial, workspace: [] });
  t.mock.timers.tick(250);
  await nextTurn();
  saver.schedule(initial);
  assert.equal(saver.dirty(), true);
  t.mock.timers.tick(250);
  release();
  await nextTurn();
  assert.deepEqual(writes, ["[]", JSON.stringify(initial.workspace)]);
  assert.equal(saver.dirty(), false);
});

test("部分写入失败时仅显式重试未保存区", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const writes: string[] = [], states: string[] = [];
  const saver = createStudioAutosave(initial, async area => {
    writes.push(area);
    if (writes.length === 2) throw new UserError(COPY.storage.revisionConflict);
  }, (_, error) => states.push(error));
  const update = { ...initial, presets: [], workspace: [] };
  saver.schedule(update);
  t.mock.timers.tick(250);
  await nextTurn();
  assert.equal(states.at(-1), COPY.storage.revisionConflict);
  saver.schedule({ ...update, workspace: [...initial.workspace] });
  t.mock.timers.tick(500);
  await nextTurn();
  assert.deepEqual(writes, ["presets", "workspace"]);
  assert.ok(saver.dirty());
  saver.retry();
  assert.equal(states.at(-1), COPY.storage.revisionConflict);
  t.mock.timers.tick(250);
  await nextTurn();
  assert.deepEqual(writes, ["presets", "workspace", "workspace"]);
  assert.equal(saver.dirty(), false);
});

test("旧写入完成时，新快照仍待保存；仅最新写入完成后显示已保存", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const saving: boolean[] = [];
  const releases: (() => void)[] = [];
  const saver = createStudioAutosave(initial, () => new Promise(resolve => releases.push(resolve)), pending => saving.push(pending));
  saver.schedule({ ...initial, workspace: [] });
  t.mock.timers.tick(250);
  await nextTurn();
  saver.schedule({ ...initial, workspace: [{ ...initial.workspace[0], Grid: true }] });
  releases[0]();
  await nextTurn();
  assert.ok(saver.dirty());
  assert.ok(saving.every(Boolean));
  t.mock.timers.tick(250);
  await nextTurn();
  assert.ok(saving.every(Boolean));
  releases[1]();
  await nextTurn();
  assert.equal(saver.dirty(), false);
  assert.equal(saving.at(-1), false);
});
