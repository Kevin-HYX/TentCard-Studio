"use client";
import { Plus } from "lucide-react";
import { userMessage } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CardProject, CardRecord, newCard, validateProject } from "@/lib/domain/model";
import { Textarea, Button, Modal } from "@/components/common/Controls";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { MotionCollapse, MotionContent } from "@/components/common/Motion";
export function syncRowHeights(container: HTMLDivElement, rows: HTMLTableRowElement[], pageChanged = false) {
  const scroller = container.querySelector<HTMLElement>('[data-slot="table-container"]')!;
  const scrollTop = scroller.scrollTop;
  const pairs = rows.map(row => Array.from(row.querySelectorAll("textarea")));
  // 分批写入、读取再写回，测整页时只触发一次同步布局。
  pairs.flat().forEach(input => { input.style.height = "0px"; });
  const heights = pairs.map(inputs => Math.max(...inputs.map(input =>
    input.scrollHeight + input.offsetHeight - input.clientHeight)));
  pairs.forEach((inputs, index) => inputs.forEach(input => { input.style.height = `${heights[index]}px`; }));
  scroller.scrollTop = pageChanged ? 0 : scrollTop;
}

function syncTableHeights(container: HTMLDivElement, pageChanged = false) {
  syncRowHeights(container, Array.from(container.querySelectorAll("tbody tr")), pageChanged);
}

function RosterTable({ page, count, jumpToRow, children }: { page: number; count: number; jumpToRow: boolean; children: ReactNode }) {
  const table = useRef<HTMLDivElement>(null);
  const previousPage = useRef(page);
  useLayoutEffect(() => {
    syncTableHeights(table.current!, !jumpToRow && page !== previousPage.current);
    previousPage.current = page;
  }, [page, count, jumpToRow]);
  useLayoutEffect(() => {
    const container = table.current!;
    let width = container.clientWidth;
    const observer = new ResizeObserver(() => {
      if (container.clientWidth !== width) {
        width = container.clientWidth;
        syncTableHeights(container);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  return <div className="roster-table" ref={table} onInput={event => {
    if (event.target instanceof HTMLTextAreaElement)
      syncRowHeights(event.currentTarget, [event.target.closest("tr")!]);
  }}>{children}</div>;
}

export function RosterDialog({
  project,
  notify,
  apply,
  close,
}: {
  project: CardProject;
  notify: (message: string) => void;
  apply: (cards: CardRecord[]) => void;
  close: () => void;
}) {
  const [rows, setRows] = useState(project.Cards),
    [error, setError] = useState(""),
    [page, setPage] = useState(0),
    [validated, setValidated] = useState(false),
    [focusId, setFocusId] = useState<string | null>(null);
  const nameInputs = useRef(new Map<string, HTMLTextAreaElement>());
  const addButton = useRef<HTMLButtonElement>(null);
  const pageCount = Math.max(1, Math.ceil(rows.length / 100));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * 100;
  const blankCount = validated ? rows.filter((row) => !row.Name.trim()).length : 0;
  useLayoutEffect(() => {
    if (focusId === null) return;
    const input = focusId === "" ? addButton.current : nameInputs.current.get(focusId);
    if (input) {
      input.focus();
      input.scrollIntoView({ block: "nearest" });
      setFocusId(null);
    }
  }, [focusId, currentPage]);
  const update = (id: string, patch: Partial<CardRecord>) => {
    setRows((current) => current.map((r) => (r.Id === id ? { ...r, ...patch } : r)));
    setError("");
  };
  const add = () => {
    if (rows.length >= 4999) notify(COPY.roster.limit);
    if (rows.length >= 5000) return;
    const row = newCard("");
    setRows((current) => [...current, row]);
    setPage(Math.floor(rows.length / 100));
    setFocusId(row.Id);
    setError("");
  };
  const remove = (id: string, index: number) => {
    const next = rows.filter((row) => row.Id !== id);
    const nextPage = Math.min(currentPage, Math.max(0, Math.ceil(next.length / 100) - 1));
    setRows(next);
    setPage(nextPage);
    setFocusId(next[Math.min(index, next.length - 1)]?.Id ?? "");
    setError("");
  };
  const save = () => {
    setValidated(true);
    setError("");
    const blank = rows.findIndex((row) => !row.Name.trim());
    if (blank >= 0) {
      setPage(Math.floor(blank / 100));
      setFocusId(rows[blank].Id);
      return;
    }
    try {
      validateProject({ ...project, Cards: rows });
      apply(rows);
    } catch (e) {
      setError(userMessage(e));
    }
  };
  return (
    <Modal
      title={COPY.roster.title}
      className="roster-dialog"
      width={960}
      close={close}
      headerActions={
        <Button ref={addButton} icon="plus" aria-disabled={rows.length >= 5000} onClick={add}>{COPY.roster.add}</Button>
      }
      footer={
        <div className="roster-footer">
          <div className="roster-navigation">
            <span className="roster-range">
              {rows.length ? COPY.roster.visibleRange(start + 1, Math.min(start + 100, rows.length), rows.length) : COPY.roster.zero}
            </span>
            {pageCount > 1 && (
              <nav className="roster-pages" aria-label={COPY.roster.pagination}>
                <Button size="sm" variant="ghost" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{COPY.app.previousPage}</Button>
                <span aria-live="polite">{COPY.app.pageCount(currentPage + 1, pageCount)}</span>
                <Button size="sm" variant="ghost" disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>{COPY.app.nextPage}</Button>
              </nav>
            )}
          </div>
          <div className="roster-actions">
            <Button onClick={close}>{COPY.app.cancel}</Button>
            <Button primary onClick={save}>{COPY.roster.apply}</Button>
          </div>
        </div>
      }
    >
      <MotionCollapse open={blankCount > 0 || !!error}>
      {(blankCount > 0 || error) && (
        <p className="roster-error" role="alert">
          {blankCount > 0 ? COPY.roster.blankNames(blankCount) : error}
        </p>
      )}
      </MotionCollapse>
      {rows.length === 0 ? (
        <div className="roster-empty">
          <span className="roster-empty-mark" aria-hidden="true"><Plus size={24} /></span>
          <strong>{COPY.roster.empty}</strong>
          <p>{COPY.roster.emptyHint}</p>
          <Button icon="plus" onClick={add}>{COPY.roster.addFirst}</Button>
        </div>
      ) : <MotionContent motionKey={currentPage}><RosterTable page={currentPage} count={rows.length} jumpToRow={focusId !== null}>
        <Table>
          <caption className="sr-only">{COPY.roster.table}</caption>
          <colgroup><col className="roster-number-column" /><col /><col /><col className="roster-action-column" /></colgroup>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{COPY.roster.rowNumber}</TableHead>
              <TableHead scope="col">{COPY.roster.primaryHeading}<span className="roster-column-hint">{COPY.roster.required}</span></TableHead>
              <TableHead scope="col">{COPY.roster.secondaryHeading}</TableHead>
              <TableHead scope="col"><span className="sr-only">{COPY.roster.actions}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(start, start + 100).map((r, i) => (
              <TableRow key={r.Id}>
                <TableCell className="roster-number"><span className="roster-first-line">{start + i + 1}</span></TableCell>
                <TableCell>
                  <Textarea
                    ref={(element) => {
                      if (element) nameInputs.current.set(r.Id, element);
                      else nameInputs.current.delete(r.Id);
                    }}
                    rows={1}
                    placeholder={COPY.roster.primaryPlaceholder}
                    aria-label={COPY.roster.primaryRow(start + i + 1)}
                    aria-required="true"
                    aria-invalid={validated && !r.Name.trim()}
                    aria-describedby={validated && !r.Name.trim() ? `roster-error-${r.Id}` : undefined}
                    value={r.Name}
                    onChange={(e) => update(r.Id, { Name: e.target.value })}
                  />
                  {validated && !r.Name.trim() && <span className="roster-field-error" id={`roster-error-${r.Id}`}>{COPY.roster.requiredPrimary}</span>}
                </TableCell>
                <TableCell>
                  <Textarea
                    rows={1}
                    placeholder={COPY.roster.secondaryPlaceholder}
                    aria-label={COPY.roster.secondaryRow(start + i + 1)}
                    value={r.English}
                    onChange={(e) => update(r.Id, { English: e.target.value })}
                  />
                </TableCell>
                <TableCell>
                  <div className="roster-first-line"><Button
                    aria-label={COPY.roster.removeRow(start + i + 1)}
                    title={COPY.roster.removeRow(start + i + 1)}
                    variant="ghost"
                    size="icon"
                    className="roster-remove"
                    icon="trash"
                    onClick={() => remove(r.Id, start + i)}
                  /></div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </RosterTable></MotionContent>}
    </Modal>
  );
}
