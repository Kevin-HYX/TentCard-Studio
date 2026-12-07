"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COPY } from "@/config/copy";
import { Button } from "@/components/common/Controls";
import { GuideInline } from "@/components/dialogs/GuideDialog";
import { tourAnchors, type TourStep } from "@/lib/state/studio-tour";

type Box = { x: number; y: number; w: number; h: number };
function spotlight(node: HTMLElement): Box {
  const rect = node.getBoundingClientRect();
  const clip = node.closest(".spec-editor")?.getBoundingClientRect();
  const x = Math.max(0, Math.round(rect.left)-3), y = Math.max(0, Math.round(rect.top)-3, clip?.top ?? 0);
  return { x, y, w: Math.min(innerWidth, Math.round(rect.right)+3)-x,
    h: Math.min(innerHeight, Math.round(rect.bottom)+3, clip?.bottom ?? innerHeight)-y };
}
const actionSteps: TourStep[] = ["1a","2a","2c","3a","3b","3c","5a","6a","final"];
function intersection(a: Box, b: Box) {
  return Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)) *
    Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
}

export function placement(boxes: Box[], w: number, h: number, width: number, height: number) {
  if (!boxes.length) return {left:(width-w)/2,top:(height-h)/2};
  const edge=12, gap=12, right=width-w-edge, bottom=height-h-edge;
  const x=Math.min(...boxes.map(b=>b.x)), y=Math.min(...boxes.map(b=>b.y));
  const r=Math.max(...boxes.map(b=>b.x+b.w)), b=Math.max(...boxes.map(b=>b.y+b.h));
  const union={x,y,w:r-x,h:b-y};
  const candidates:number[][]=[];
  for (const left of [r+gap,x-w-gap]) for (const top of [(y+b-h)/2,y,b-h]) candidates.push([left,top]);
  for (const top of [b+gap,y-h-gap]) for (const left of [(x+r-w)/2,x,r-w]) candidates.push([left,top]);
  candidates.push([right,bottom],[right,edge],[edge,bottom],[edge,edge]);
  // 投影边界组成的网格也覆盖标题栏下方、并排面板之间的空位。
  const xs=[edge,right,...boxes.flatMap(v=>[v.x-w,v.x+v.w])];
  const ys=[edge,bottom,...boxes.flatMap(v=>[v.y-h,v.y+v.h])];
  for(const left of xs) for(const top of ys) candidates.push([left,top]);
  let best={left:edge,top:edge}, least=Infinity, envelope=Infinity;
  for(const [cx,cy] of candidates) {
    const left=Math.max(edge,Math.min(cx,right)), top=Math.max(edge,Math.min(cy,bottom));
    const card={x:left,y:top,w,h};
    const overlap=boxes.reduce((sum,v)=>sum+intersection(card,v),0), outer=intersection(card,union);
    if(overlap<least || (overlap===least && outer<envelope)) {
      best={left,top}; least=overlap; envelope=outer;
      if (!overlap && !outer) break;
    }
  }
  return best;
}

export function StudioTour({ step, next, finish }: {step: TourStep; next: () => void; finish: (later?:boolean) => void}) {
  const maskId = useId();
  const [host,setHost] = useState<HTMLElement>(document.body);
  const [boxes,setBoxes] = useState<Box[]>([]);
  const [position,setPosition] = useState({left:12,top:12});
  const layer = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const portals = () => {
      const dialogs = document.querySelectorAll<HTMLElement>('.studio-modal[data-state="open"]');
      setHost(dialogs[dialogs.length-1] ?? document.body);
    };
    portals();
    const observer = new MutationObserver(portals);
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-state"]});
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = layer.current!, panel = card.current!;
    if (!el.isConnected) return;
    el.showPopover();
    panel.focus({preventScroll:true});
    const selector = tourAnchors[step];
    const anchors = () => selector ? Array.from(host.querySelectorAll<HTMLElement>(selector)).filter(n=>!n.closest(".guide-floating,.guide-dialog")) : [];
    const targets = anchors();
    if (step === "1c" || step === "1b") {
      const first=targets.find(n=>n.closest(".spec-editor"));
      const editor=first?.closest(".spec-editor");
      if(first && editor) editor.scrollTop += first.getBoundingClientRect().top-editor.getBoundingClientRect().top-8;
    }
    function update() {
      const rects = anchors().map(spotlight).filter(b => b.w > 0 && b.h > 0);
      setBoxes(rects);
      const w=panel.offsetWidth, h=panel.offsetHeight;
      const pos=placement(rects,w,h,innerWidth,innerHeight);
      if (host.matches(".studio-modal") && !host.dataset.tourDock &&
          rects.some(rect=>intersection(rect,{x:pos.left,y:pos.top,w,h})>0)) {
        host.dataset.tourDock=innerWidth>=820 ? "side" : "bottom";
      }
      host.style.setProperty("--tour-card-height",h+"px");
      setPosition(pos);
    }
    update();
    const observer = new ResizeObserver(update);
    targets.forEach(node => observer.observe(node)); observer.observe(panel);
    const content = new MutationObserver(records => {
      if (records.some(record => !el.contains(record.target))) update();
    });
    content.observe(host,{childList:true,subtree:true});
    window.addEventListener("resize",update);
    document.addEventListener("scroll",update,true);
    document.addEventListener("animationend",update,true);
    document.addEventListener("transitionend",update,true);
    return () => {
      observer.disconnect(); content.disconnect(); window.removeEventListener("resize",update);
      document.removeEventListener("scroll",update,true); document.removeEventListener("animationend",update,true);
      document.removeEventListener("transitionend",update,true);
      delete host.dataset.tourDock; host.style.removeProperty("--tour-card-height");
      if (el.matches(":popover-open")) el.hidePopover();
    };
  }, [step,host]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Tab" && actionSteps.includes(step)) {
        const selector = step === "final" ? "" : tourAnchors[step];
        const focusable = "button:not(:disabled),[tabindex='0']:not(:disabled)";
        const anchors = selector ? Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(n=>!n.closest(".guide-floating,.guide-dialog")) : [];
        const controls = [...anchors.flatMap(node=>node.matches(focusable) ? [node] : Array.from(node.querySelectorAll<HTMLElement>(focusable))),
          ...card.current!.querySelectorAll<HTMLButtonElement>("button")];
        const index = controls.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.shiftKey ? (index <= 0 ? controls.length-1 : index-1) : (index+1)%controls.length;
        e.preventDefault(); controls[next].focus();
      }
      if (e.key === "Escape" && !e.isComposing) {
        e.preventDefault(); e.stopImmediatePropagation(); finish();
      }
    }
    window.addEventListener("keydown",key,true);
    return () => window.removeEventListener("keydown",key,true);
  }, [finish,step]);
  const copy = COPY.tour[step];
  const action = actionSteps.includes(step);
  const path = "M0 0H"+innerWidth+"V"+innerHeight+"H0Z "+boxes.map(b =>
    "M"+b.x+" "+b.y+"h"+b.w+"v"+b.h+"h-"+b.w+"Z").join(" ");
  return createPortal(<div ref={layer} className="studio-tour-layer" popover="manual" data-step={step}>
    <svg aria-hidden="true"><defs><mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
      <rect width="100%" height="100%" fill="var(--paper)"/>
      {boxes.map((b,i)=><rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill="var(--welcome-mask)"/>)}
    </mask></defs><rect className="tour-shade" width="100%" height="100%" mask={`url(#${maskId})`}/>
      {action && <path d={path} fillRule="evenodd" fill="transparent" pointerEvents="visiblePainted"/>}
      {boxes.map((b,i) => <rect className="tour-outline" key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={6} style={step === "final" ? {pointerEvents:"all"} : undefined}/>)}</svg>
    <section className="studio-tour-card" tabIndex={-1} ref={card} style={position} role="region" aria-labelledby="tour-title">
      <header><span aria-hidden="true">{step === "final" ? COPY.guide.done : step[0] + " / 6"}</span><h2 id="tour-title"><GuideInline text={copy.title}/></h2></header>
      <p><GuideInline text={copy.body}/></p><footer>
        {step !== "final" && <Button variant="ghost" onClick={() => finish(step === "2c")}>{step === "2c" ? COPY.guide.later : COPY.guide.skip}</Button>}
        <Button primary onClick={next}>{copy.action}</Button></footer>
    </section></div>,host);
}
