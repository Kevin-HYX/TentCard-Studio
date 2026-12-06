"use client";

import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";

import { toggleVariants } from "./toggle";
import { useReducedMotion } from "@/components/common/Motion";

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
  }
>({
  size: "default",
  variant: "default",
  spacing: 0,
});

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 0,
  children,
  ref: forwardedRef,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
  }) {
  const root = React.useRef<React.ComponentRef<typeof ToggleGroupPrimitive.Root>>(null);
  const indicator = React.useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  React.useImperativeHandle(forwardedRef, () => root.current!, []);
  // 直接测量当前选项，不依赖等宽按钮；字体与窗口尺寸变化后重新定位。
  const position = React.useCallback(() => {
    const group = root.current, marker = indicator.current;
    if (!group || !marker) return;
    const selected = group.querySelector<HTMLElement>('[data-slot="toggle-group-item"][data-state="on"]');
    group.dataset.motionSelection = String(!!selected);
    if (!selected) return;
    marker.style.width = `${selected.offsetWidth}px`;
    marker.style.height = `${selected.offsetHeight}px`;
    marker.style.transform = `translate(${selected.offsetLeft}px, ${selected.offsetTop}px)`;
  }, []);
  React.useLayoutEffect(() => { position(); });
  React.useEffect(() => {
    const group = root.current;
    if (!group || props.type !== 'single') return;
    const observer = new ResizeObserver(position);
    const selection = new MutationObserver(position);
    observer.observe(group);
    for (const item of group.querySelectorAll('[data-slot="toggle-group-item"]')) observer.observe(item);
    selection.observe(group, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    const frame = requestAnimationFrame(() => { group.dataset.motionReady = 'true'; });
    return () => { observer.disconnect(); selection.disconnect(); cancelAnimationFrame(frame); };
  }, [position, props.type]);
  return (
    <ToggleGroupPrimitive.Root
      ref={root}
      data-motion-group={props.type === 'single' || undefined}
      data-reduced-motion={reduced || undefined}
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ "--gap": spacing } as React.CSSProperties}
      className={cn(
        "group/toggle-group flex w-fit items-center gap-[--spacing(var(--gap))] rounded-md data-[spacing=default]:data-[variant=outline]:shadow-xs",
        className,
      )}
      {...props}
    >
      {props.type === 'single' && <span ref={indicator} className="motion-selection" aria-hidden="true" />}
      <ToggleGroupContext.Provider value={{ variant, size, spacing }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext);

  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      data-variant={context.variant || variant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        toggleVariants({
          variant: context.variant || variant,
          size: context.size || size,
        }),
        "w-auto min-w-0 shrink-0 px-3 focus:z-10 focus-visible:z-10",
        "data-[spacing=0]:rounded-none data-[spacing=0]:shadow-none data-[spacing=0]:first:rounded-l-md data-[spacing=0]:last:rounded-r-md data-[spacing=0]:data-[variant=outline]:border-l-0 data-[spacing=0]:data-[variant=outline]:first:border-l",
        className,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Item>
  );
}

export { ToggleGroup, ToggleGroupItem };
