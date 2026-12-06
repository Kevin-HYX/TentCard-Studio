import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { newCard, text } from '@/lib/domain/model';
import { format } from 'ssf';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
export interface ImportSheet { name: string; rows: string[][] }
function check(rows: string[][], name: string) { if (rows.length > 5001 || rows.some(r => r.length > 100)) throw new UserError(COPY.import.sheetLimit(name)); }
export function parseCsv(content: string): ImportSheet {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false, closed = false;
  content = content.replace(/^\uFEFF/, '');
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (quoted) { if (c === '"') { if (content[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } } else cell += c; continue; }
    if (c === '"') { if (cell || closed) throw new UserError(COPY.import.invalidQuote); quoted = true; }
    else if (c === ',') { row.push(cell); cell = ''; closed = false; }
    else if (c === '\r' || c === '\n') { if (c === '\r' && content[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; closed = false; if (rows.length > 5001) throw new UserError(COPY.import.rowLimit); }
    else { if (closed) throw new UserError(COPY.import.afterQuote); cell += c; }
  }
  if (quoted) throw new UserError(COPY.import.unclosedQuote);
  if (cell || row.length || closed) { row.push(cell); rows.push(row); }
  check(rows, COPY.import.csvSheet); return { name: COPY.import.csvSheet, rows };
}
export async function readImport(name: string, data: ArrayBuffer): Promise<ImportSheet[]> {
  if (data.byteLength > 20 * 1024 * 1024) throw new UserError(COPY.import.tooLarge);
  if (/\.csv$/i.test(name)) { let content: string; try { content = new TextDecoder('utf-8', { fatal: true }).decode(data); } catch { throw new UserError(COPY.import.csvEncoding); } return [parseCsv(content)]; }
  if (!/\.xlsx$/i.test(name)) throw new UserError(COPY.import.fileType);
  try {
    return await readWorkbook(data);
  } catch (cause) {
    if (cause instanceof UserError) throw cause;
    throw new UserError(COPY.import.parseFailed, { cause });
  }
}

async function readWorkbook(data: ArrayBuffer): Promise<ImportSheet[]> {
  const { default: ExcelJS } = await import('exceljs');
  // 旧版 Excel 输出使用 x:workbook / x:worksheet 标签；ExcelJS 仅识别无前缀标签。
  // 只规范化主表格和文档扩展属性标签，保留关系属性、文字和其他命名空间。
  const entries = unzipSync(new Uint8Array(data)); let changed = false;
  const namespaces = new Set(['http://schemas.openxmlformats.org/spreadsheetml/2006/main', 'http://schemas.openxmlformats.org/officeDocument/2006/extended-properties']);
  for (const [path, bytes] of Object.entries(entries)) {
    if (!path.endsWith('.xml')) continue;
    let xml = strFromU8(bytes);
    const prefixes = [...xml.matchAll(/xmlns:([\w.-]+)=["']([^"']+)["']/g)].filter(m => namespaces.has(m[2])).map(m => m[1]);
    for (const prefix of prefixes) {
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      xml = xml.replace(new RegExp(`(<\\/?)${escaped}:`, 'g'), '$1');
      changed = true;
    }
    if (prefixes.length) entries[path] = strToU8(xml);
  }
  const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(changed ? zipSync(entries).buffer as ArrayBuffer : data);
  return workbook.worksheets.map(sheet => {
    if (sheet.rowCount > 5001 || sheet.columnCount > 100) throw new UserError(COPY.import.sheetLimit(sheet.name));
    const rows: string[][] = [];
    for (let r = 1; r <= sheet.rowCount; r++) {
      const row: string[] = [];
      for (let c = 1; c <= sheet.columnCount; c++) {
        const cell = sheet.getCell(r, c), raw = cell.value;
        const value = raw && typeof raw === 'object' && 'result' in raw ? raw.result : raw;
        row.push((typeof value === 'number' || value instanceof Date) ? format(cell.numFmt || 'General', value, { date1904: workbook.properties.date1904 }) : cell.text);
      }
      rows.push(row);
    }
    return { name: sheet.name, rows };
  });
}
export function matchImportHeaders(headers: string[]) {
  return {
    primary: headers.findIndex(h => /^(主要名称|名称|公司名称|单位名称|姓名|name|primary(?: name)?)$/i.test(h.trim())),
    secondary: headers.findIndex(h => /^(次要名称|英文|英文名|英文名称|english(?: name)?|secondary(?: name)?)$/i.test(h.trim())),
  };
}

export function mapSheet(sheet: ImportSheet, nameColumn: number, englishColumn: number) {
  const count = sheet.rows[0]?.length ?? 0;
  if (nameColumn < 0 || nameColumn >= count) throw new UserError(COPY.import.selectPrimary);
  if (englishColumn < -1 || englishColumn >= count) throw new UserError(COPY.import.invalidSecondary);
  const cards = [], emptyRows: number[] = []; let blankRows = 0;
  for (let i = 1; i < sheet.rows.length; i++) {
    const row = sheet.rows[i]; if (row.every(c => !c.trim())) { blankRows++; continue; }
    const cell = (n: number) => (row[n] ?? '').trim().replace(/\r\n?/g, '\n');
    const name = cell(nameColumn), english = cell(englishColumn);
    if (!name) { emptyRows.push(i + 1); continue; } text(name, COPY.import.primaryRow(i + 1)); text(english, COPY.import.secondaryRow(i + 1));
    cards.push(newCard(name, english));
  }
  return { cards, emptyRows, blankRows };
}

export function importBlocker(result: ReturnType<typeof mapSheet>, skip: boolean, existingCount: number) {
  if (result.emptyRows.length && !skip) return COPY.import.emptyNames(result.emptyRows.join(COPY.app.listSeparator));
  if (!result.cards.length) return COPY.import.noValidRows;
  if (existingCount + result.cards.length > 5000)
    return existingCount > 0 ? COPY.import.appendLimit(existingCount, result.cards.length) : COPY.validation.cardLimit;
  return "";
}
