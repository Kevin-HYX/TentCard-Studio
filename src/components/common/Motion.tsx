"use client";
import {
  cloneElement, createContext, isValidElement, useContext, useEffect,
  useLayoutEffect, useRef, useState, useSyncExternalStore,
  type ReactElement, type ReactNode, type RefObject,
} from 'react';

const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const EXIT_MS = 180;
const LAYOUT_MS = 260;
const PresenceContext = createContext(true);
const subscribe = (listener: () => void) => {
  const query = window.matchMedia(MOTION_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(MOTION_QUERY).matches, () => true);
}
export const useMotionPresent = () => useContext(PresenceContext);

// 只保留最后一次已提交的内容。重新打开会取消退出，不累计定时器或旧操作。
function useRetained(children: ReactNode, present: boolean, duration: number) {
  const retained = useRef<ReactNode>(present ? children : null);
  const [, render] = useState(0);
  const reduced = useReducedMotion();
  useLayoutEffect(() => { if (present) retained.current = children; });
  useEffect(() => {
    if (present || !retained.current) return;
    const timer = window.setTimeout(() => { retained.current = null; render(n => n + 1); }, reduced ? 0 : duration);
    return () => window.clearTimeout(timer);
  }, [present, reduced, duration]);
  return present ? children : retained.current;
}

/** 弹窗的退出生命周期保留在业务条件之外，Radix 仍负责焦点和遮罩。 */
export function MotionPresence({ children, fade = false }: { children: ReactNode; fade?: boolean }) {
  const parentPresent = useMotionPresent();
  const present = parentPresent && children !== null && children !== undefined && children !== false;
  const content = useRetained(children, present, EXIT_MS + 40);
  if (!content) return null;
  const element = fade && isValidElement(content) ? cloneElement(content as ReactElement<Record<string, unknown>>, {
    'data-motion-presence': present ? 'open' : 'closed',
    inert: !present || undefined,
    'aria-hidden': !present || undefined,
  }) : content;
  return <PresenceContext.Provider value={present}>{element}</PresenceContext.Provider>;
}

/** 设置区域用网格展开，退出期间立即停止交互，完成后再卸载内容。 */
export function MotionCollapse({ open, children, className = '', horizontal = false }: {
  open: boolean; children: ReactNode; className?: string; horizontal?: boolean;
}) {
  const content = useRetained(children, open, LAYOUT_MS + 40);
  if (!open && !content && !horizontal) return null;
  return <div className={`motion-collapse${horizontal ? ' motion-collapse-horizontal' : ''} ${className}`} data-open={open} inert={!open} aria-hidden={!open || undefined}>
    <div className="motion-collapse-clip">{content}</div>
  </div>;
}

/** 仅对离散内容切换播放短过渡；输入、拖动和数值实时更新不等待动画。 */
export function useContentMotion<T extends HTMLElement>(ref: RefObject<T | null>, value: unknown, duration = 200) {
  const reduced = useReducedMotion();
  const previous = useRef(value);
  const running = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const changed = previous.current !== value;
    previous.current = value;
    const node = ref.current;
    if (reduced) { running.current?.cancel(); running.current = null; return; }
    if (!changed || !node || typeof node.animate !== 'function') return;
    const opacity = running.current?.playState === 'running' ? getComputedStyle(node).opacity : '.55';
    running.current?.cancel();
    running.current = node.animate([{ opacity }, { opacity: 1 }], {
      duration, easing: 'cubic-bezier(0.22,1,0.36,1)',
    });
  }, [ref, value, reduced, duration]);
  useEffect(() => () => running.current?.cancel(), []);
}

/** 内容在同一位置替换时保留组件与焦点，仅更新可见层。 */
export function MotionContent({ children, motionKey, className = '' }: { children: ReactNode; motionKey: unknown; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useContentMotion(ref, motionKey);
  return <div ref={ref} className={`motion-content ${className}`}>{children}</div>;
}
