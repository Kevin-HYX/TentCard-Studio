import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COPY, setLocale} from '../../src/config/copy.ts';
import {firstPreviewHint, previewHintText, pageArrow, revealCard} from '../../src/lib/state/studio-navigation.ts';

function fixture(top = 500, bottom = 600) {
 const calls = {scroll:[], animation:[], cancelled:0};
 const tile = {
  classList:{contains:name => name === 'is-selected'},
  getBoundingClientRect:() => ({top,bottom,left:250,right:450}),
  animate:(frames,options) => { calls.animation.push({frames,options}); return {cancel:() => calls.cancelled++}; }
 };
 const container = {
  isConnected:true, clientTop:2, clientLeft:2, clientHeight:300, clientWidth:400,
  scrollTop:400, scrollLeft:0, scrollHeight:2000, scrollWidth:400,
  getBoundingClientRect:() => ({top:100,left:200}),
  querySelector:selector => { assert.equal(selector,'[data-card-id="target"]'); return tile; },
  scrollTo:options => calls.scroll.push(options)
 };
 return {container,tile,calls};
}

test('下方台卡滚到完整可见位置，只调用预览容器的滚动',() => {
 const {container,calls} = fixture();
 assert.equal(revealCard(container,'target','sidebar'),true);
 assert.deepEqual(calls.scroll,[{top:606,left:0,behavior:'smooth'}]);
 assert.equal(calls.animation.length,1);
});
test('上方台卡回滚到可见位置，计入容器边框',() => {
 const {container,calls} = fixture(20,120); revealCard(container,'target');
 assert.equal(calls.scroll[0].top,310);
});
test('同页可见台卡无脉冲，跨页定位显示脉冲',() => {
 const {container,calls} = fixture(200,300); revealCard(container,'target','sidebar');
 assert.deepEqual(calls.scroll,[{top:400,left:0,behavior:'instant'}]);
 assert.equal(calls.animation.length,0);
 revealCard(container,'target','cross-page');
 assert.equal(calls.animation.length,1);
});
test('大于视口的台卡优先显示顶部，滚动不越界',() => {
 const {container,calls} = fixture(600,1000); revealCard(container,'target');
 assert.equal(calls.scroll[0].top,890);
 container.scrollHeight = 1000; revealCard(container,'target');
 assert.equal(calls.scroll[1].top,700);
});
test('左右被遮挡时同样定位到容器内',() => {
 const {container,tile,calls} = fixture();
 container.scrollWidth = 1000;
 tile.getBoundingClientRect = () => ({top:200,bottom:300,left:800,right:900});
 revealCard(container,'target'); assert.equal(calls.scroll[0].left,306);
});
test('快速重新选择会取消前次提示动画',() => {
 const {container,calls} = fixture(); revealCard(container,'target','sidebar'); revealCard(container,'target','sidebar');
 assert.equal(calls.cancelled,1); assert.equal(calls.animation.length,2);
});
test('已离开网格、卡片不存在或选择已改变时忽略旧定位请求',() => {
 const {container,tile,calls} = fixture();
 container.isConnected = false; assert.equal(revealCard(container,'target'),false);
 container.isConnected = true; container.querySelector = () => null; assert.equal(revealCard(container,'target'),false);
 container.querySelector = () => tile; tile.classList.contains = () => false; assert.equal(revealCard(container,'target'),false);
 assert.equal(calls.scroll.length,0); assert.equal(calls.animation.length,0);
});
test('减少动态效果时直接定位，不播放提示动画',() => {
 const before = globalThis.matchMedia;
 globalThis.matchMedia = () => ({matches:true});
 try {
  const {container,calls} = fixture(); revealCard(container,'target','sidebar');
  assert.equal(calls.scroll[0].behavior,'instant'); assert.equal(calls.animation.length,0);
 } finally {
  if (before) globalThis.matchMedia = before; else delete globalThis.matchMedia;
 }
});


test('同一会话分别提示首次网格和立体预览，切项目或重新进入不重复', () => {
 const values = new Map();
 const session = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
 const grid = firstPreviewHint('grid', session);
 assert.deepEqual(grid, {view:'grid', key:'gridHint'});
 assert.equal(previewHintText(grid,'grid'),COPY.studio.gridHint);
 try {
  setLocale('en');
  assert.equal(previewHintText(grid,'grid'),'Double-click any card to edit');
  assert.equal(previewHintText(grid,'3d'),null);
  assert.equal(previewHintText(grid,null),null);
 } finally { setLocale('zh'); }
 assert.equal(firstPreviewHint('grid', session), null);
 assert.deepEqual(firstPreviewHint('3d', session), {view:'3d',key:'gestureHint'});
 assert.equal(firstPreviewHint('3d', session), null);
 assert.equal(firstPreviewHint('grid', session), null);
});

test('普通方向键翻卡，方向控件、输入法、组合键和已处理事件不翻卡', t => {
 class Target {
  constructor(selector) { this.selector = selector; }
  closest(selectors) { return selectors.split(',').includes(this.selector) ? this : null; }
 }
 const previous = Object.getOwnPropertyDescriptor(globalThis, 'Element');
 Object.defineProperty(globalThis, 'Element', { configurable:true, value:Target });
 t.after(() => {
  if (previous) Object.defineProperty(globalThis, 'Element', previous);
  else delete globalThis.Element;
 });
 const arrow = { key:'ArrowRight', target:new Target('main') };
 assert.equal(pageArrow(arrow),1);
 assert.equal(pageArrow({...arrow,key:'ArrowLeft'}),-1);
 for (const flag of ['altKey','metaKey','ctrlKey','shiftKey','defaultPrevented','isComposing'])
  assert.equal(pageArrow({...arrow,[flag]:true}),0);
 for (const selector of ['input','textarea','[data-slot=toggle-group]','[role=radiogroup]','[role=slider]','.card-scene-viewport'])
  assert.equal(pageArrow({...arrow,target:new Target(selector)}),0);
 const inDialog = {...arrow,target:new Target('[role=dialog]')};
 assert.equal(pageArrow(inDialog),0);
 assert.equal(pageArrow(inDialog,true),1);
});
