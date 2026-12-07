"use client";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ZoomIn, X, PanelLeft } from "lucide-react";
import { getCopy, type Locale } from "@/config/copy";
import { Button, Modal } from "@/components/common/Controls";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FloatingGuide } from "@/components/guide/FloatingGuide";
import { GuideUiSlice } from "@/components/guide/GuideUiSlice";
import { inlineParts, type GuideBlock, type Guides } from "@/lib/guide/parse-guide";
import type { Measure } from "@/lib/layout/layout";

export function GuideInline({ text }: { text: string }) {
  return inlineParts(text).map((part,i) => typeof part === "string" ? part : "code" in part ?
    <code key={i}>{part.code}</code> : <strong key={i}><GuideInline text={part.bold}/></strong>);
}

type ImageBlock = Extract<GuideBlock, {type:"image"}>;
export function GuideDialog({ guides, outerLocale, measure, close, replayTour, mode, changeMode }: {
  mode: "modal" | "floating"; changeMode: (mode:"modal" | "floating") => void;
  guides: Guides; outerLocale: Locale; measure: Measure; close: () => void; replayTour?: () => void;
}) {
  const [locale, setGuideLocale] = useState<Locale>(outerLocale);
  const floating = mode === "floating";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const hasDrawer = floating || narrow;
  const drawerId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  function closeDrawer() {
    setDrawerOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  function onEscapeKeyDown(event: KeyboardEvent) {
    if (drawerOpen) {
      event.preventDefault();
      event.stopPropagation();
      closeDrawer();
    }
  }
  useLayoutEffect(() => {
    if (drawerOpen) nav.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus({preventScroll:true});
  }, [drawerOpen]);
  useLayoutEffect(() => {
    if (floating) return;
    const desktop = matchMedia("(min-width:760px)");
    const reset = () => { setNarrow(!desktop.matches); if (desktop.matches) setDrawerOpen(false); };
    reset();
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, [floating]);
  const [index, choose] = useState(0);
  const [image, zoom] = useState<ImageBlock | null>(null);
  const opener = useRef<HTMLButtonElement>(null), body = useRef<HTMLElement>(null);
  const c = getCopy(locale), chapters = guides[locale], chapter = chapters[index];
  useLayoutEffect(() => { if (body.current) body.current.scrollTop = 0; }, [index, locale]);
  function block(item: GuideBlock, i: number): ReactNode {
    switch (item.type) {
      case "ui-slice": return <GuideUiSlice key={i} id={item.id} locale={locale} measure={measure} openStyle={() => choose(1)} />;
      case "heading": return <h3 key={i}><GuideInline text={item.text}/></h3>;
      case "paragraph": return <p key={i}><GuideInline text={item.text}/></p>;
      case "quote": return <blockquote key={i}><GuideInline text={item.text}/></blockquote>;
      case "list": {
        const List = item.ordered ? "ol" : "ul";
        return <List key={i}>{item.items.map((blocks,j) => <li key={j}>{blocks.map(block)}</li>)}</List>;
      }
      case "table": return <div key={i} className="guide-table"><table>
        <thead><tr>{item.rows[0].map((cell,j) => <th key={j}><GuideInline text={cell}/></th>)}</tr></thead>
        <tbody>{item.rows.slice(1).map((row,r) => <tr key={r}>{row.map((cell,j) => <td key={j}><GuideInline text={cell}/></td>)}</tr>)}</tbody>
      </table></div>;
      case "image": return <figure key={i}><button type="button" aria-label={c.guide.zoom + " · " + item.alt}
        onClick={e => { opener.current = e.currentTarget; zoom(item); }}><img alt={item.alt} src={item.src}/><ZoomIn size={18}/></button>
        <figcaption>{item.alt}</figcaption></figure>;
    }
  }
  const headerLeading = hasDrawer && <Button ref={trigger} variant="ghost" size="icon" className="guide-drawer-toggle"
    aria-label={c.guide.contents} title={c.guide.contents} aria-expanded={drawerOpen} aria-controls={drawerId}
    onClick={() => setDrawerOpen(!drawerOpen)}><PanelLeft size={17}/></Button>;
  const headerActions = <>{replayTour && <Button onClick={() => {setDrawerOpen(false); changeMode(floating ? "modal" : "floating");}}>
    {floating ? c.guide.expand : c.guide.follow}</Button>}<div className="guide-languages" role="group" aria-label={c.guide.language}>
      {(["zh","en"] as const).map(l => <button type="button" key={l} lang={l} aria-pressed={locale === l} onClick={() => setGuideLocale(l)}>
        {getCopy(l === "zh" ? "en" : "zh").locale.switchLabel}</button>)}</div></>;
  const footer=<div className="project-dialog-footer">{replayTour && <Button className="footer-start" icon="reload" onClick={replayTour}>{c.guide.replay}</Button>}
      <Button onClick={close}>{c.app.close}</Button></div>;
  const contents=<nav ref={nav} id={drawerId} inert={hasDrawer && !drawerOpen} aria-label={c.guide.contents} className="guide-contents"><h3>{c.guide.contents}</h3>
        {chapters.map((ch,j) => <button key={j} type="button" aria-current={index === j ? "page" : undefined}
          onClick={() => {choose(j);if(drawerOpen) closeDrawer();}} onKeyDown={e => {
            const next = {ArrowDown:j+1, ArrowRight:j+1, ArrowUp:j-1, ArrowLeft:j-1, Home:0, End:chapters.length-1}[e.key];
            if (next === undefined) return;
            e.preventDefault();
            const target = (next + chapters.length) % chapters.length;
            if (!drawerOpen) choose(target);
            e.currentTarget.parentElement!.querySelectorAll("button")[target].focus();
          }}>{ch.title}</button>)}</nav>;
  const content=<><div className={`guide-layout${hasDrawer ? " guide-layout-drawer" : ""}`} data-drawer-open={drawerOpen} lang={locale}>
      {drawerOpen && <button type="button" tabIndex={-1} className="guide-drawer-backdrop"
        aria-label={c.app.close} onClick={closeDrawer}/>}
      {contents}
      <article ref={body} className="guide-article" inert={drawerOpen}><h2>{chapter.title}</h2>
        <div key={index}>{chapter.blocks.map(block)}</div>
        <footer><Button disabled={!index} onClick={() => choose(index-1)}>{c.guide.previous}</Button>
          <Button disabled={index === chapters.length-1} onClick={() => choose(index+1)}>{c.guide.next}</Button></footer>
      </article>
    </div>
    {image && <Dialog open onOpenChange={open => { if (!open) zoom(null); }}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="guide-lightbox"
        onCloseAutoFocus={e => { e.preventDefault(); opener.current?.focus(); }}>
        <img src={image.src} alt={image.alt}/><DialogTitle>{image.alt}</DialogTitle>
        <Button className="guide-lightbox-close" aria-label={c.app.close} onClick={() => zoom(null)}><X size={16}/></Button>
      </DialogContent></Dialog>}
  </>;
  const props={title:c.guide.title, close, closeLabel:c.app.closeDialog,headerLeading,headerActions,onEscapeKeyDown,footer,children:content};
  return floating ? <FloatingGuide {...props} lightbox={!!image}/> :
    <Modal {...props} className="guide-dialog" width={1160}/>;

}
