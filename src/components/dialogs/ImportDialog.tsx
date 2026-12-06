"use client";
import { Check } from "lucide-react";
import { UserError, userMessage } from "@/lib/user-error";
import { useLocale } from "@/lib/state/locale";
import { COPY, getLocale } from "@/config/copy";
import { useMemo, useState } from "react";
import { CardRecord } from "@/lib/domain/model";
import { ImportSheet, importBlocker, mapSheet, matchImportHeaders } from "@/lib/io/import";
import { SelectField, Checkbox, Button, Modal } from "@/components/common/Controls";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { MotionCollapse, MotionContent } from "@/components/common/Motion";
export function ImportDialog({
  replace,
  existingCount,
  skip,
  setOptions,
  apply,
  close,
}: {
  replace: boolean;
  existingCount: number;
  skip: boolean;
  setOptions: (r: boolean, s: boolean) => void;
  apply: (cards: CardRecord[], replace: boolean) => void;
  close: () => void;
}) {
  const [sheets, setSheets] = useState<ImportSheet[]>([]),
    [sheetIndex, setIndex] = useState(0),
    [nameColumn, setName] = useState(-1),
    [englishColumn, setEnglish] = useState(-1),
    [filename, setFilename] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const locale = useLocale();
  const sheet = sheets[sheetIndex];
  const mapping = useMemo(() => {
    if (!sheet || nameColumn < 0) return null;
    try {
      return { result: mapSheet(sheet, nameColumn, englishColumn) };
    } catch (cause) {
      return { cause };
    }
  }, [sheet, nameColumn, englishColumn, locale]);
  const failure = error || (mapping && !mapping.result ? userMessage(mapping.cause, COPY.import.parseFailed) : "");
  const result = mapping?.result;
  const blocker = result ? importBlocker(result, skip, replace ? 0 : existingCount) : "";
  const feedback = failure || blocker;
  const step = !sheet ? 0 : result && !blocker && !failure ? 2 : 1;
  const changeOptions = (replace: boolean, skip: boolean) => {
    setError("");
    setOptions(replace, skip);
  };
  const choose = (all: ImportSheet[], i: number) => {
    setIndex(i);
    setError("");
    const headers = all[i]?.rows[0] ?? [];
    const columns = matchImportHeaders(headers);
    setName(columns.primary);
    setEnglish(columns.secondary);
  };
  async function read(file: File, input: HTMLInputElement) {
    setBusy(true);
    setError("");
    try {
      if (file.size > 20 * 1024 * 1024)
        throw new UserError(COPY.import.tooLarge);
      const data = await file.arrayBuffer();
      const worker = new Worker(new URL("../../lib/io/import.worker.ts", import.meta.url));
      const result = await new Promise<ImportSheet[]>((resolve, reject) => {
        const timeout = setTimeout(() => {
          worker.terminate();
          reject(new UserError(COPY.import.timeout));
        }, 30000);
        worker.onmessage = (e) => {
          clearTimeout(timeout);
          worker.terminate();
          e.data.error
            ? reject(new UserError(e.data.error))
            : resolve(e.data.sheets);
        };
        worker.onerror = () => {
          clearTimeout(timeout);
          worker.terminate();
          reject(new UserError(COPY.import.parseFailed));
        };
        worker.postMessage({ name: file.name, data, locale: getLocale() }, [data]);
      });
      if (!result.length) throw new UserError(COPY.import.noSheets);
      setSheets(result);
      choose(result, 0);
      setFilename(file.name);
    } catch (e) {
      setError(userMessage(e, COPY.import.parseFailed));
    } finally {
      input.value = "";
      setBusy(false);
    }
  }
  const submit = () => {
    try {
      if (!sheet) throw new UserError(COPY.import.chooseFirst);
      if (!mapping) throw new UserError(COPY.import.selectPrimary);
      if (!mapping.result) throw mapping.cause;
      const result = mapping.result;
      if (blocker) throw new UserError(blocker);
      apply(result.cards, replace);
    } catch (e) {
      setError(userMessage(e, COPY.import.parseFailed));
    }
  };
  return (
    <Modal
      className="import-dialog"
      title={COPY.import.title}
      width={820}
      close={close}
      busy={busy}
      footer={
        <div className="explicit-modal-footer">
          <Button onClick={close}>{COPY.app.cancel}</Button>
          <Button primary disabled={busy || step !== 2} onClick={submit}>{COPY.import.submit}</Button>
        </div>
      }
    >
      <ol className="import-stepper">
        {COPY.import.steps.map((label, index) => (
          <li key={index} aria-current={index === step ? "step" : undefined} data-complete={index < step || undefined}>
            <span className="step-number" aria-hidden="true">{index < step ? <Check size={15} /> : index + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>
      <div className="import-columns">
        <div className="import-panel">
          <h4>{COPY.import.chooseFile}</h4>
          <label className="upload-box">
            {busy ? COPY.import.reading : filename || COPY.import.chooseExcelCsv}
            <input
              aria-label={COPY.import.fileInput}
              type="file" disabled={busy}
              accept=".xlsx,.csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void read(f, e.currentTarget);
              }}
            />
          </label>
          <h4 className="subheading">{COPY.import.worksheet}</h4>
          <SelectField
            aria-label={COPY.import.worksheet}
            value={sheetIndex}
            disabled={!sheets.length}
            onValueChange={(value) => choose(sheets, +value)}
          >
            {!sheets.length && <option value={0}>{COPY.import.chooseFileFirst}</option>}
            {sheets.map((s, i) => (
              <option key={i} value={i}>
                {s.name}
              </option>
            ))}
          </SelectField>
          <h4 className="subheading">{COPY.import.mapping}</h4>
          {([
            [COPY.import.primaryColumn, COPY.import.requiredTag, COPY.import.requiredName, nameColumn, setName],
            [COPY.import.secondaryColumn, COPY.import.optionalTag, COPY.import.optionalName, englishColumn, setEnglish],
          ] as const).map(([label, tag, ariaLabel, value, setter], i) => (
            <label className="mapping-row" key={i}>
              <span className="mapping-label">{label}<small>{tag}</small></span>
              <SelectField
                aria-label={ariaLabel}
                value={value}
                onValueChange={(value) => {
                  setError("");
                  setter(+value);
                }}
              >
                <option value={-1}>
                  {i === 0 ? COPY.import.selectColumn : COPY.import.omitSecondary}
                </option>
                {sheet?.rows[0]?.map((h, i) => (
                  <option value={i} key={i}>
                    {h || COPY.import.column(i + 1)}
                  </option>
                ))}
              </SelectField>
            </label>
          ))}
        </div>
        <div className="import-panel">
          <h4>{COPY.import.preview}</h4>
          <MotionContent motionKey={`${filename}|${sheetIndex}`} className="import-table">
            {sheet ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    {sheet.rows[0]?.slice(0, 4).map((h, i) => (
                      <TableHead key={i}>{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sheet.rows.slice(1, 4).map((r, i) => (
                    <TableRow key={i}>
                      {r.slice(0, 4).map((c, j) => (
                        <TableCell key={j}>{c}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="empty">{COPY.import.waiting}</p>
            )}
          </MotionContent>
          <p className="import-summary" data-warning={!!blocker || !!result?.emptyRows.length || undefined}>
            {mapping?.result &&
              COPY.import.counts(mapping.result.cards.length, mapping.result.emptyRows.length, mapping.result.blankRows)}
          </p>
          <h4 className="subheading">{COPY.import.mode}</h4>
          <RadioGroup
            className="import-mode"
            value={replace ? "replace" : "append"}
            onValueChange={(value) => changeOptions(value === "replace", skip)}
            aria-label={COPY.import.mode}
          >
            <label>
              <RadioGroupItem value="append" />{COPY.import.append}</label>
            <label>
              <RadioGroupItem value="replace" />{COPY.import.replace}</label>
          </RadioGroup>
          <label className="check-row">
            <Checkbox
              checked={skip}
              onCheckedChange={(value) => changeOptions(replace, value === true)}
            />{COPY.import.skipInvalid}</label>
        </div>
      </div>
      <MotionCollapse open={!!feedback}>{feedback && <p className="field-error" role="alert">{feedback}</p>}</MotionCollapse>
    </Modal>
  );
}
