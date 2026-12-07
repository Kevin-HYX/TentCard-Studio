import test from "node:test";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import assert from "node:assert/strict";
import { useState, Children, Fragment, createElement, isValidElement, useRef, type ReactNode, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getCopy, getLocale } from "@/config/copy";
import { GuideDialog } from "@/components/dialogs/GuideDialog";
import { GuideUiSlice } from "@/components/guide/GuideUiSlice";
import { ProjectDialogs } from "@/components/dialogs/ProjectDialogs";
import { Modal } from "@/components/common/Controls";
import { parseGuide, sliceIds, inlineParts } from "@/lib/guide/parse-guide";
import { loadGuides } from "@/lib/guide/load-guides";
import { createSampleProject } from "@/lib/domain/sample-project";
import { defaultSpec, manual, validateProject } from "@/lib/domain/model";
import type { Measure } from "@/lib/layout/layout";

const measure: Measure = (s,f) => ({ width:s.length*f.size*.52,left:0,right:s.length*f.size*.52,ascent:f.size*.8,descent:f.size*.2 });
const noop = () => {};
test("sample project has six fresh bilingual records, explicit breaks, one monolingual and one manual card", () => {
  const spec = {...defaultSpec(),WidthMm:200};
  const zh = createSampleProject("zh",spec), en = createSampleProject("en");
  for (const project of [zh,en]) {
    validateProject(project);
    assert.equal(new Set(project.Cards.map(c => c.Id)).size,6);
    assert.deepEqual(project.Cards.map(manual),[false,false,false,false,true,false]);
    assert.equal(project.Cards[4].VerticalAlignmentOverride,0);
    assert.equal(project.Cards[3].English,"");
  }
  assert.equal(zh.Name,"示例交流会"); assert.equal(en.Name,"Sample Conference");
  assert.equal(zh.Spec.WidthMm,200); assert.equal(en.Spec.WidthMm,150);
  assert.deepEqual(zh.Cards.map(c => c.Name),["林知远","国际交流与合作办公室","陈思语\n特邀主讲嘉宾","云川人工智能研究院","张明轩","香港中文大学（深圳）"]);
  assert.deepEqual(en.Cards.map(c => c.Name),["Prof. Zhiyuan Lin","Office of Global Engagement & Partnership","Siyu Chen\nKeynote Speaker","Northstar AI Research Lab","Mingxuan Zhang","The Chinese University of Hong Kong, Shenzhen"]);
  en.Cards.forEach((c,i) => { if (i !== 3) {assert.equal(c.English,zh.Cards[i].Name);assert.equal(c.Name,zh.Cards[i].English);} });
});

test("both source manuals have eight chapters, six ordered live slices and rich text without specification comments", async () => {
  const guides = await loadGuides();
  for (const chapters of Object.values(guides)) {
    assert.equal(chapters.length,8);
    const blocks = chapters.flatMap(c => c.blocks);
    assert.deepEqual(blocks.flatMap(b => b.type === "ui-slice" ? [b.id] : []),sliceIds);
    assert.ok(["heading","paragraph","list","quote","table"].every(type => blocks.some(b => b.type === type)));
    assert.ok(chapters[0].title.includes("1")); assert.doesNotMatch(JSON.stringify(chapters),/<!--|ui-slice:|INTERACTIVE_TOUR/);
  }
  assert.deepEqual(inlineParts("**A** and `B`"),[{bold:"A"}," and ",{code:"B"}]);
  assert.deepEqual(parseGuide("# Intro\n> Preamble\n---\n## Example\n![Paper](../public/guide/test.webp)")[0].blocks,
    [{type:"image",alt:"Paper",src:"/guide/test.webp"}]);
});

test("six bilingual sandboxes use real controls and both topbars adapt to their container width", () => {
  const sheet = postcss.parse(readFileSync("src/app/globals.css", "utf8"));
  const layouts = new Map<string, string>();
  sheet.walkAtRules("container", query => {
    if (query.params.startsWith("header-space")) {
      query.walkDecls(decl => { layouts.set(query.params + "/" + decl.prop, decl.value); });
    }
  });
  assert.match(layouts.get("header-space (max-width:1120px)/grid-template-areas")!, /"logo title tools" "project project saved"/);
  assert.equal(layouts.get("header-space (max-width:480px)/grid-column"), "1 / -1");
  for (const locale of ["en","zh"] as const) {
    const c = getCopy(locale);
    const labels = [c.spec.toolbarButton,c.spec.bottomMarginMm,c.studio.searchPlaceholder,c.roster.primaryNameInput,c.preview.foldAngle,c.print.noMarks];
    sliceIds.forEach((id,i) => {
      const html = renderToStaticMarkup(createElement(GuideUiSlice,{ id,locale,measure,openStyle:noop })).replaceAll("&amp;","&");
      assert.ok(html.includes(labels[i]), id);
      assert.ok(html.includes('data-slice="'+id+'"'));
      if (i > 0) assert.match(html,/<canvas/);
      for (const signature of [
        ["topbar","project-picker","project-trigger","brand-icon","brand-tools","actions"],["spec-preset-section","spec-preview","number"],
        ["sidebar-search-field","row-number","sidebar-footer"],["guide-proof-stage","properties-title","property-row"],
        ["single-card-scene","card-scene-viewport","camera-views",c.preview.resetView],["foreignObject","export-section","print-warning"],
      ][i]) assert.ok(html.includes(signature),id+" "+signature);
    });
  }
});

function elements(node: ReactNode): ReactElement<any>[] {
  return Children.toArray(node).flatMap(child => isValidElement<{children?: ReactNode}>(child)
    ? [child,...elements(child.props.children)] : []);
}
test("sandbox margin and max size reflow real previews while the adjusted card keeps 36 pt", () => {
  const c = getCopy("en");
  const baselines: number[][] = [], sizes: number[][] = [];
  function Exercise() {
    const phase = useRef(0);
    const slice = GuideUiSlice({id:"spec-margins-batch",locale:"en",measure,openStyle:noop}).props.children;
    const nodes = elements(slice.type(slice.props));
    const layouts = nodes.filter(n => n.props.layout).map(n => n.props.layout);
    baselines.push(layouts.map(l => l.lines[0].baseline));
    sizes.push(layouts.map(l => l.mainSize));
    if (phase.current === 0) { phase.current++; nodes.find(n => n.props.label === c.spec.bottomMarginMm)!.props.change(30); }
    else if (phase.current === 1) { phase.current++; nodes.find(n => n.props.label === c.spec.nameSizeLimit)!.props.change(24); }
    return null;
  }
  renderToStaticMarkup(createElement(Exercise));
  assert.ok(baselines[1].every((v,i) => v < baselines[0][i]));
  assert.deepEqual(sizes.map(s => s[1]),[36,36,36]);
  assert.ok(sizes[2][0] <= 24 && sizes[1][0] > sizes[2][0]);
});

test("sandbox grid filters actual thumbnails and double-click selects a card in single view", () => {
  const c = getCopy("en");
  function Exercise() {
    const phase = useRef(0);
    const slice = GuideUiSlice({id:"stage-grid-3d-slice",locale:"en",measure,openStyle:noop}).props.children;
    const nodes = elements(slice.type(slice.props));
    const grid = nodes.find(n => n.props.label === c.studio.workMode)!;
    if (phase.current === 0) { phase.current++; grid.props.select(1); }
    else if (phase.current === 1) {
      phase.current++; assert.equal(nodes.filter(n => n.props.onDoubleClick).length,3);
      nodes.find(n => n.props.label === c.studio.cardFilter)!.props.select(2);
    } else if (phase.current === 2) {
      phase.current++; const cards = nodes.filter(n => n.props.onDoubleClick);
      assert.equal(cards.length,1); assert.equal(cards[0].props["aria-label"],c.guide.names[4]);
      cards[0].props.onDoubleClick();
    } else {
      assert.equal(grid.props.value,0);
      assert.ok(nodes.some(n => n.props.layout?.lines.some((line: {text:string}) => line.text.includes("Mingxuan"))));
    }
    return null;
  }
  renderToStaticMarkup(createElement(Exercise));
});

test("sandbox print shows the real unfolded proof, optional fold, crop geometry and full-size reference", () => {
  const c = getCopy("en");
  function Exercise() {
    const phase = useRef(0);
    const slice = GuideUiSlice({id:"print-marks-scale-slice",locale:"en",measure,openStyle:noop}).props.children;
    const nodes = elements(slice.type(slice.props));
    const preview = nodes.find(node => node.props.unfolded)!;
    const lines = nodes.filter(node => node.type === "line");
    if (phase.current++ === 0) {
      assert.equal(preview.props.foldLine,true);
      assert.equal(lines.length,8);
      nodes.find(node => node.props.onCheckedChange)!.props.onCheckedChange(false);
      nodes.find(node => node.props.label === c.print.cropStyle)!.props.select(2);
      nodes.find(node => node.props.label === c.print.settings)!.props.select(1);
    } else {
      assert.equal(preview.props.foldLine,false);
      assert.equal(lines.length,4);
      assert.ok(nodes.some(node => node.props.className === "guide-reference"));
    }
    return null;
  }
  renderToStaticMarkup(createElement(Exercise));
});

test("guide session switches its own language, isolates nested image dismissal and resets on reopen", t => {
  const locale = getLocale();
  const write = t.mock.fn();
  const storage = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{value:{setItem:write},configurable:true});
  t.after(() => { if (storage) Object.defineProperty(globalThis,"localStorage",storage); else Reflect.deleteProperty(globalThis,"localStorage"); });
  const guides = {zh:parseGuide("## 中文章\n![图](/image.svg)"),en:parseGuide("## Chapter\n![Paper](/image.svg)")};
  const close = t.mock.fn();
  function Session({ interact }: {interact:boolean}) {
    const phase = useRef(0);
    const modal = GuideDialog({guides,outerLocale:"zh",mode:"modal",changeMode:noop,measure,close});
    const controls = elements([modal.props.headerActions,modal.props.children]);
    if (interact && phase.current === 0) {
      phase.current++; controls.find(e => e.props.lang === "en")!.props.onClick();
    } else if (interact && phase.current === 1) {
      phase.current++; assert.equal(modal.props.title,getCopy("en").guide.title);
      controls.find(e => e.props["aria-label"]?.includes("Paper"))!.props.onClick({currentTarget:null});
    } else if (interact && phase.current === 2) {
      phase.current++;
      const nested = controls.find(e => e.props.open && e.props.onOpenChange)!;
      assert.ok(nested); nested.props.onOpenChange(false);
    } else {
      assert.ok(!controls.some(e => e.props.open && e.props.onOpenChange));
    }
    return createElement(Fragment,null,modal.props.title,modal.props.children,modal.props.footer);
  }
  const english = renderToStaticMarkup(createElement(Session,{interact:true}));
  assert.match(english,/User Guide/); assert.match(english,/Chapter/);
  const reopened = renderToStaticMarkup(createElement(Session,{interact:false}));
  assert.ok(reopened.includes(getCopy("zh").guide.title)); assert.equal(getLocale(),locale);
  assert.equal(write.mock.callCount(),0); assert.equal(close.mock.callCount(),0);
});

test("sample action uses the selected preset and only appears on the new-project footer", () => {
  const spec = {...defaultSpec(),Name:"Workshop",HeightMm:120};
  let created;
  for (const kind of ["new","rename"] as const) {
    const view = ProjectDialogs({form: kind === "new" ? {kind,name:"",preset:spec.Name} : {kind,id:"1",name:"A"},
      changeForm:noop,presets:[spec],canDownload:true,create:p => {created=p;},rename:noop,saveFile:noop,deleteTarget:null,
      cancelDelete:noop,confirmDelete:noop,error:"",clearError:noop,report:e => {throw e;},close:noop});
    const modal = elements(view).find(e => e.type === Modal)!;
    const buttons = elements(modal.props.footer);
    const sample = buttons.find(e => e.props.children === getCopy().guide.sample);
    if (kind === "new") { sample!.props.onClick(); assert.equal(created!.Spec.HeightMm,120); }
    else assert.equal(sample,undefined);
  }
});

test("follow-along preserves chapter and language; the header drawer handles Escape before closing the guide", async () => {
  const guides=await loadGuides();
  const original=getLocale();
  function Session() {
    const phase=useRef(0);
    const [mode,changeMode]=useState<"modal"|"floating">("modal");
    const view=GuideDialog({guides,outerLocale:"zh",mode,changeMode,measure,close:noop,replayTour:noop});
    const nodes=elements([view.props.headerLeading,view.props.headerActions,view.props.children]);
    const choose=(text:string)=>nodes.find(n=>n.props.children===text)!.props.onClick();
    switch(phase.current++) {
      case 0: nodes.find(n=>n.props.lang==="en")!.props.onClick(); break;
      case 1: choose(guides.en[2].title); break;
      case 2: choose(getCopy("en").guide.follow); break;
      case 3: assert.equal(mode,"floating"); assert.equal(view.props.title,getCopy("en").guide.title);
        assert.equal(nodes.find(n=>n.type==="h2")!.props.children,guides.en[2].title);
        nodes.find(n=>n.props["aria-expanded"]===false)!.props.onClick(); break;
      case 4: {
        const toggle=view.props.headerLeading;
        assert.equal(toggle.props["aria-expanded"],true);
        assert.equal(toggle.props["aria-label"],getCopy("en").guide.contents);
        assert.equal(toggle.props["aria-controls"], nodes.find(n=>n.type==="nav")!.props.id);
        assert.equal(nodes.find(n=>n.type==="article")!.props.inert,true);
        const escape=new Event("keydown",{cancelable:true});
        view.props.onEscapeKeyDown(escape);
        assert.equal(escape.defaultPrevented,true);
        break;
      }
      case 5: nodes.find(n=>n.props["aria-expanded"]===false)!.props.onClick(); break;
      case 6: choose(guides.en[4].title); break;
      case 7: assert.ok(nodes.some(n=>n.props["aria-expanded"]===false)); choose(getCopy("en").guide.expand); break;
      default: assert.equal(mode,"modal"); assert.equal(nodes.find(n=>n.type==="h2")!.props.children,guides.en[4].title);
    }
    return null;
  }
  renderToStaticMarkup(createElement(Session));
  function Welcome() {
    const view=GuideDialog({guides,outerLocale:"en",mode:"modal",changeMode:noop,measure,close:noop});
    return view.props.headerActions;
  }
  assert.doesNotMatch(renderToStaticMarkup(createElement(Welcome)),/Follow Along/);
  assert.equal(getLocale(),original);
});
