"use client";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MotionContent, MotionPresence } from "./Motion";

export type ToastMessage = { message: string; error: boolean };
const subscribe = () => () => {};

export function Toast({ message, progress, dismiss }: {
  message: ToastMessage | null;
  progress: string;
  dismiss: () => void;
}) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [hovered, setHovered] = useState(false);
  const remaining = useRef(0);
  const paused = hovered || !!progress;

  useEffect(() => {
    remaining.current = message?.error ? 5000 : 3500;
  }, [message]);
  useEffect(() => {
    if (!message || paused) return;
    const start = performance.now();
    const timer = window.setTimeout(dismiss, remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= performance.now() - start;
    };
  }, [message, paused, dismiss]);

  const content = progress || message?.message;
  useEffect(() => {
    if (!content) setHovered(false);
  }, [content]);
  const error = !progress && message?.error;
  if (!hydrated) return null;
  return createPortal(<div aria-live="polite"><MotionPresence fade>{content && <div className="studio-toast" data-error={error || undefined}
    role={error ? "alert" : "status"}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <MotionContent motionKey={progress ? "progress" : message} className="notice-content">
      {progress && <span className="busy-spinner" />}{content}
    </MotionContent>
  </div>}</MotionPresence></div>, document.body);
}
