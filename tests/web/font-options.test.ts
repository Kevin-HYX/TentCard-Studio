import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLocalFonts } from '../../src/lib/font/fonts';
import { COPY } from '../../src/config/copy';
import { fontIdentity, fontLabel, fontMatches, uniqueFonts, rememberFont } from '../../src/lib/font/font-options';

test('字体选择支持中英文别名和多关键词搜索', () => {
  assert.equal(fontLabel('Microsoft YaHei'), '微软雅黑');
  assert.equal(fontMatches('Microsoft YaHei', '微软'), true);
  assert.equal(fontMatches('微软雅黑', 'microsoft yahei'), true);
  assert.equal(fontMatches('Times New Roman', 'TIMES roman'), true);
  assert.equal(fontMatches('SimSun', '黑体'), false);
});
test('字体列表去除空项和别名重复，最近使用保持唯一且有限', () => {
  assert.deepEqual(uniqueFonts(['', 'SimSun', '宋体', 'Arial', 'arial']), ['SimSun', 'Arial']);
  assert.equal(fontIdentity(' 微软雅黑 '), fontIdentity('Microsoft YaHei'));
  assert.deepEqual(rememberFont(['SimSun', 'Arial'], '宋体'), ['宋体', 'Arial']);
  assert.equal(rememberFont(Array.from({length:12}, (_,i) => `Font ${i}`), 'Arial').length, 8);
});

test('本机字体区分权限拒绝、待授权及空列表，重新读取可恢复', async (t) => {
  const browser = { isSecureContext: true, queryLocalFonts: async (): Promise<unknown[]> => [] };
  const permissions = { query: async () => ({ state: 'denied' }) };
  for (const [name, value] of Object.entries({ window: browser, navigator: { permissions } })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  await assert.rejects(readLocalFonts(), { message: COPY.font.permissionDenied });
  permissions.query = async () => ({ state: 'prompt' });
  await assert.rejects(readLocalFonts(), { message: COPY.font.permissionPending });
  permissions.query = async () => ({ state: 'granted' });
  await assert.rejects(readLocalFonts(), { message: COPY.font.emptyLibrary });
  browser.queryLocalFonts = async () => { throw new DOMException('Access blocked', 'NotAllowedError'); };
  await assert.rejects(readLocalFonts(), { message: COPY.font.permissionDenied });
  browser.isSecureContext = false;
  await assert.rejects(readLocalFonts(), { message: COPY.font.unsupportedBrowser });
  browser.isSecureContext = true;
  browser.queryLocalFonts = async () => [{ family: 'Arial' }];
  assert.deepEqual(await readLocalFonts(), [{ family: 'Arial' }]);
});
