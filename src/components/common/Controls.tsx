"use client";
import { toggleLocale, useLocale } from "@/lib/state/locale";
import { COPY } from "@/config/copy";
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  Globe,
  Info,
  PanelsTopLeft,
  Save,
  Printer,
  Settings2,
  Import,
  Plus,
  Pencil,
  RotateCcw,
  ChevronDown,
  Trash2,
  Check,
  LayoutGrid,
  X,
  Search,
  Download,
} from "lucide-react";
import { Button as BaseButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox as BaseCheckbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useMotionPresent } from "./Motion";
export { FontPicker as FontField } from "@/components/font/FontPicker";
export { Input } from "@/components/ui/input";
export { Textarea } from "@/components/ui/textarea";
const DisabledContext = createContext(false);
const icons = {
  globe: Globe,
  info: Info,
  card: PanelsTopLeft,
  save: Save,
  print: Printer,
  settings: Settings2,
  import: Import,
  plus: Plus,
  edit: Pencil,
  reload: RotateCcw,
  chevron: ChevronDown,
  trash: Trash2,
  check: Check,
  grid: LayoutGrid,
  search: Search,
  download: Download,
};
type IconName = keyof typeof icons;
export function Icon({ name }: { name: IconName }) {
  const Glyph = icons[name];
  return (
    <Glyph
      className="studio-icon"
      size={18}
      strokeWidth={1.7}
      aria-hidden="true"
    />
  );
}
export function Button({
  children,
  primary,
  icon,
  className,
  variant,
  disabled,
  ...props
}: ComponentProps<typeof BaseButton> & { primary?: boolean; icon?: IconName }) {
  const busy = useContext(DisabledContext);
  return (
    <BaseButton
      type="button"
      {...props}
      disabled={disabled || busy}
      variant={variant ?? (primary ? "default" : "outline")}
      className={cn("studio-button", className)}
    >
      {icon && <Icon name={icon} />}
      {children}
    </BaseButton>
  );
}
export function submitNameOnEnter(event: React.KeyboardEvent<HTMLInputElement>, submit: () => void) {
  if (event.key !== "Enter" || event.nativeEvent.isComposing || event.repeat || event.defaultPrevented ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  submit();
}

export function LanguageToggle() {
  useLocale();
  return <Button className="lang-toggle" variant="ghost" icon="globe" onClick={toggleLocale}
    aria-label={COPY.locale.switchAria} title={COPY.locale.switchAria}>{COPY.locale.switchLabel}</Button>;
}
export function Checkbox(props: ComponentProps<typeof BaseCheckbox>) {
  const busy = useContext(DisabledContext);
  return <BaseCheckbox {...props} disabled={props.disabled || busy} />;
}
// 允许现有业务以 option 声明选项，交互由 Radix Select 统一管理。
export function SelectField({
  value,
  onValueChange,
  children,
  className,
  disabled,
  "aria-label": label,
}: {
  value: string | number;
  onValueChange: (value: string) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  "aria-label": string;
}) {
  const busy = useContext(DisabledContext);
  const options: { value: string; label: ReactNode }[] = [];
  Children.forEach(children, (child) => {
    if (
      isValidElement<{ value?: string | number; children?: ReactNode }>(child)
    )
      options.push({
        value: String(child.props.value ?? child.props.children ?? ""),
        label: child.props.children,
      });
  });
  const empty = "__empty_selection__";
  return (
    <Select
      value={String(value) || empty}
      onValueChange={(v) => onValueChange(v === empty ? "" : v)}
      disabled={disabled || busy}
    >
      <SelectTrigger
        aria-label={label}
        className={cn("studio-select w-full", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value || empty}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.5,
  className = "",
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className={className}>
      <span>{label}</span>
      <Input
        aria-label={label}
        type="number"
        value={draft ?? String(value)}
        onFocus={() => setDraft(String(value))}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = e.target.valueAsNumber;
          if (
            Number.isFinite(n) &&
            n >= (min ?? -Infinity) &&
            n <= (max ?? Infinity)
          )
            onChange(n);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}
export function Modal({
  title,
  className,
  headerActions,
  headerLeading,
  onEscapeKeyDown,
  onKeyDown,
  closeLabel = COPY.app.closeDialog,
  width = 650,
  children,
  footer,
  close,
  busy = false,
}: {
  title: ReactNode;
  className?: string;
  headerActions?: ReactNode;
  headerLeading?: ReactNode;
  onEscapeKeyDown?: ComponentProps<typeof DialogContent>["onEscapeKeyDown"];
  onKeyDown?: ComponentProps<typeof DialogContent>["onKeyDown"];
  width?: number;
  closeLabel?: string;
  children: ReactNode;
  footer: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const present = useMotionPresent();
  const blocked = busy || !present;
  // 在子控件 autoFocus 或父弹窗禁用触发按钮之前记录焦点。
  const [returnFocus] = useState(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return { opener, parentDialog: opener?.closest(".studio-modal") };
  });
  return (
    <Dialog
      open={present}
      onOpenChange={(open) => {
        if (!open && !blocked) close();
      }}
    >
      <DialogContent
        onKeyDown={blocked ? undefined : onKeyDown}
        inert={!present || undefined}
        className={cn("studio-modal p-0 gap-0", className)}
        style={{ width, maxWidth: "calc(100vw - 32px)" }}
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={event => {
          event.preventDefault();
          const { opener, parentDialog } = returnFocus;
          if (parentDialog && (!parentDialog.isConnected || parentDialog.getAttribute("data-state") === "closed")) return;
          const dialogs = document.querySelectorAll<HTMLElement>('.studio-modal[data-state="open"]');
          const top = dialogs[dialogs.length - 1];
          if (top && !top.contains(opener)) return;
          if (opener?.isConnected && opener !== document.body && !opener.closest('[inert], [data-state="closed"]')) {
            opener.focus({ preventScroll: true });
          } else if (!top) {
            // 删除项目或创建首个项目后，原按钮可能已随视图卸载。
            const target = document.querySelector<HTMLElement>('.project-menu[data-state="open"] input')
              ?? document.querySelector<HTMLElement>('.project-trigger, .project-welcome .empty-state-actions button');
            target?.focus({ preventScroll: true });
          }
        }}
        onEscapeKeyDown={(e) => {
          onEscapeKeyDown?.(e);
          if (blocked || document.activeElement?.closest(".guide-floating,.guide-lightbox")) e.preventDefault();
        }}
        onFocusOutside={event => { if (event.target instanceof Element && event.target.closest(".studio-tour-layer,.guide-floating,.guide-lightbox")) event.preventDefault(); }}
        onPointerDownOutside={event => { if (event.target instanceof Element && event.target.closest(".studio-tour-layer,.guide-floating,.guide-lightbox")) event.preventDefault(); }}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="studio-modal-header">
          {headerLeading}
          <DialogTitle>{title}</DialogTitle>
          {headerActions && (
            <div className="studio-modal-header-actions">
              <DisabledContext.Provider value={blocked}>
                {headerActions}
              </DisabledContext.Provider>
            </div>
          )}
          <BaseButton
            variant="ghost"
            size="icon-sm"
            disabled={blocked}
            onClick={close}
            aria-label={closeLabel}
          >
            <X className="size-4" />
          </BaseButton>
        </DialogHeader>
        <div className="studio-modal-body">
          <DisabledContext.Provider value={blocked}>
            <fieldset disabled={blocked}>{children}</fieldset>
          </DisabledContext.Provider>
        </div>
        <div className="studio-modal-footer">
          <DisabledContext.Provider value={blocked}>
            {footer}
          </DisabledContext.Provider>
        </div>
      </DialogContent>
    </Dialog>
  );
}
