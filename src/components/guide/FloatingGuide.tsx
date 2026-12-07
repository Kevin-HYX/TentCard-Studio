"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/common/Controls";
import { SelectPortalContainer } from "@/components/ui/select";

export function FloatingGuide({title, headerLeading, headerActions, onEscapeKeyDown, children, footer, closeLabel, close, lightbox}: {
  title: string; headerLeading: ReactNode; onEscapeKeyDown: (e: KeyboardEvent) => void; headerActions: ReactNode; children: ReactNode; footer: ReactNode;
  closeLabel: string; close: () => void; lightbox: boolean;
}) {
  const [windowEl] = useState(() => document.createElement("section"));
  const offset = useRef<{x:number;y:number} | null>(null);
  function move(x:number,y:number) {
    windowEl.style.left = Math.max(12,Math.min(innerWidth-windowEl.offsetWidth-12,x))+"px";
    windowEl.style.top = Math.max(12,Math.min(innerHeight-windowEl.offsetHeight-12,y))+"px";
  }
  useLayoutEffect(() => {
    windowEl.className="guide-floating";
    windowEl.popover="manual";
    windowEl.setAttribute("role","dialog");
    function attach() {
      // 与当前业务窗共享焦点范围；同一个门户节点保留草稿和滚动位置。
      const dialogs=document.querySelectorAll('.studio-modal[data-state=open]:not(.guide-dialog)');
      const parent=dialogs[dialogs.length-1] ?? document.body;
      if(windowEl.parentElement!==parent) {
        parent.appendChild(windowEl);
        windowEl.removeAttribute("aria-hidden");
      }
      if(!lightbox && !windowEl.matches(":popover-open")) windowEl.showPopover();
      if(lightbox && windowEl.matches(":popover-open")) windowEl.hidePopover();
    }
    function resize() {
      if(windowEl.style.left && windowEl.matches(":popover-open")) {
        const rect=windowEl.getBoundingClientRect(); move(rect.left,rect.top);
      }
    }
    attach();
    const observer=new MutationObserver(attach);
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-state"]});
    window.addEventListener("resize",resize);
    return () => { observer.disconnect(); window.removeEventListener("resize",resize); windowEl.remove(); };
  },[windowEl,lightbox]);
  useLayoutEffect(() => {windowEl.setAttribute("aria-label",title);},[windowEl,title]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.isComposing || lightbox || !(event.target instanceof Element)
        || !windowEl.contains(event.target) || event.target.closest('[role="listbox"]')) return;
      // 在业务弹窗的 Radix 文档监听器之前，将 Escape 交给持焦的指南。
      event.stopPropagation();
      onEscapeKeyDown(event);
      if (!event.defaultPrevented) close();
      event.preventDefault();
    }
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [windowEl, lightbox, onEscapeKeyDown, close]);
  function drag(e:PointerEvent<HTMLElement>) {
    if(e.button!==0 || (e.target as Element).closest("button")) return;
    const rect=windowEl.getBoundingClientRect();
    offset.current={x:e.clientX-rect.left,y:e.clientY-rect.top};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  return createPortal(<SelectPortalContainer.Provider value={windowEl}><div className="guide-companion">
    <header className="studio-modal-header" onPointerDown={drag}
      onPointerMove={e=>{if(offset.current) move(e.clientX-offset.current.x,e.clientY-offset.current.y);}}
      onLostPointerCapture={()=>{offset.current=null;}}>
      {headerLeading}<strong>{title}</strong><div className="studio-modal-header-actions">{headerActions}</div>
      <Button size="icon" variant="ghost" aria-label={closeLabel} onClick={close}><X size={16}/></Button>
    </header>{children}<div className="studio-modal-footer">{footer}</div>
  </div></SelectPortalContainer.Provider>,windowEl);
}
