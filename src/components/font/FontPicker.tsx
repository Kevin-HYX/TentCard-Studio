"use client";
import { COPY } from "@/config/copy";
import { useId, useMemo, useState } from "react";
import {
  Check,
  ChevronsUpDown,
  RefreshCw,
  LoaderCircle,
  Type,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useFontLibrary } from "./FontLibrary";
import {
  fontIdentity,
  fontLabel,
  fontMatches,
  uniqueFonts,
} from "@/lib/font/font-options";
import { MotionCollapse, MotionContent } from "@/components/common/Motion";
import { cn } from "@/lib/utils";

export function FontPicker({
  label,
  value,
  onChange,
  sample,
}: {
  label: string;
  value: string;
  onChange: (family: string) => void;
  sample?: string;
}) {
  const library = useFontLibrary(),
    id = useId();
  const [open, setOpen] = useState(false),
    [search, setSearch] = useState(""),
    [limit, setLimit] = useState(80);
  const selectedFamily = library.families.find(
    (f) => fontIdentity(f) === fontIdentity(value),
  );
  const missing = library.loaded && !selectedFamily;
  const defaultSample = COPY.font.sample;
  const previewText =
    (sample ?? defaultSample).replace(/\r?\n/g, " ").trim().slice(0, 36) || defaultSample;
  const filtered = useMemo(
    () => uniqueFonts(library.families).filter((f) => fontMatches(f, search)),
    [library.families, search],
  );
  const recent = library.recent.filter(
    (f) =>
      library.families.some((item) => fontIdentity(item) === fontIdentity(f)) &&
      fontMatches(f, search),
  );
  const remaining = filtered.filter(
    (f) => search || !recent.some((r) => fontIdentity(r) === fontIdentity(f)),
  );
  const select = (family: string) => {
    onChange(family);
    library.remember(family);
    setOpen(false);
  };
  const item = (family: string) => (
    <CommandItem
      key={family}
      value={family}
      onSelect={() => select(family)}
      className="font-option"
    >
      <div className="font-option-copy">
        <span
          className="font-option-name"
          style={{ fontFamily: JSON.stringify(family) }}
        >
          {fontLabel(family)}
          {fontLabel(family) !== family && <small>{family}</small>}
        </span>
        <span
          className="font-option-sample"
          style={{ fontFamily: JSON.stringify(family) }}
        >
          {previewText}
        </span>
      </div>
      {fontIdentity(family) === fontIdentity(value) && (
        <Check className="size-4 text-primary" aria-label={COPY.font.current} />
      )}
    </CommandItem>
  );
  return (
    <div className="font-field font-picker">
      <Label htmlFor={id}>{label}</Label>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setSearch("");
            setLimit(80);
            if (!library.loaded && !library.loading)
              void library.load().catch(() => {});
          }
        }}
      >
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            className={cn("font-trigger", missing && "font-unavailable")}
          >
            <Type className="size-4 shrink-0 text-muted-foreground" />
            <span
              className="truncate"
              style={{ fontFamily: JSON.stringify(selectedFamily ?? value) }}
            >
              {fontLabel(value)}
            </span>
            <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="font-popover p-0"
          align="center"
          side="left"
          collisionPadding={12}
          sideOffset={8}
        >
          <div className="font-picker-heading">
            <strong>{COPY.font.choose}</strong>
            {library.loaded && <span>{COPY.font.count(library.families.length)}</span>}
          </div>
          <Command shouldFilter={false} loop label={COPY.font.list}>
            <CommandInput
              autoFocus
              placeholder={COPY.font.searchPlaceholder}
              aria-label={COPY.font.search}
              value={search}
              onValueChange={(text) => {
                setSearch(text);
                setLimit(80);
              }}
            />
            <MotionContent className="font-results-motion" motionKey={library.loaded ? "loaded" : library.error ? "error" : "loading"}>
            {library.loading ? <div className="font-loading" role="status">
              <LoaderCircle className="size-4 animate-spin" />{COPY.font.reading}</div> :
            <CommandList className="font-results">
              {library.loaded && (
                <CommandEmpty>{COPY.font.noMatches}</CommandEmpty>
              )}
              {recent.length > 0 && !search && (
                <CommandGroup heading={COPY.font.recent}>
                  {recent.map(item)}
                </CommandGroup>
              )}
              {filtered.length > 0 && (
                <CommandGroup heading={COPY.font.all}>
                  {remaining.slice(0, limit).map(item)}
                </CommandGroup>
              )}
              {remaining.length > limit && (
                <CommandItem
                  value="__more__"
                  onSelect={() => setLimit((n) => n + 80)}
                  className="justify-center text-primary"
                >{COPY.font.showMore(remaining.length - limit)}</CommandItem>
              )}
            </CommandList>}
            </MotionContent>
          </Command>
          <MotionCollapse open={!!library.error}>
          {library.error && (
            <div className="font-picker-error">
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription>{library.error}</AlertDescription>
              </Alert>
              <Button
                variant="outline"
                onClick={() => {
                  void library.load().catch(() => {});
                }}
              >
                <RefreshCw className="size-4" />{COPY.font.reload}</Button>
            </div>
          )}
          </MotionCollapse>
        </PopoverContent>
      </Popover>
      <MotionCollapse open={missing}>
      {missing && (
        <small className="font-missing">{COPY.font.missing}</small>
      )}
      </MotionCollapse>
    </div>
  );
}
