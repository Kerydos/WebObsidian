// GFM 표 원문을 구조화해 행·열 추가/삭제 후 다시 원문으로 조립한다.
// 셀 안의 이스케이프된 파이프(\|)는 원문 그대로 유지한다.

export interface TableModel {
  header: string[];
  separator: string[];
  rows: string[][];
}

const SEPARATOR_CELL = /^:?-+:?$/;

function splitTableRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);
  const cells: string[] = [];
  let current = '';
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\\' && text[index + 1] === '|') {
      current += '\\|';
      index += 1;
      continue;
    }
    if (text[index] === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += text[index];
  }
  cells.push(current.trim());
  return cells;
}

function isSeparatorRow(cells: string[]) {
  return cells.length > 0 && cells.every((cell) => SEPARATOR_CELL.test(cell));
}

// 표 위젯의 원문(머리글/구분 행 포함)을 파싱한다. 형식이 맞지 않으면 null.
export function parseTableText(text: string): TableModel | null {
  const lines = text.replace(/\n$/, '').split('\n');
  if (lines.length < 2) return null;
  const header = splitTableRow(lines[0]);
  const separator = splitTableRow(lines[1]);
  if (!isSeparatorRow(separator)) return null;
  const rows = lines.slice(2).map(splitTableRow);
  return { header, separator, rows };
}

function rowText(cells: string[], columnCount: number) {
  const padded = cells.slice(0, columnCount);
  while (padded.length < columnCount) padded.push('');
  return `| ${padded.join(' | ')} |`;
}

export function buildTableText(model: TableModel): string {
  const columnCount = Math.max(
    model.header.length,
    model.separator.length,
    ...model.rows.map((row) => row.length),
    1,
  );
  return [
    rowText(model.header, columnCount),
    rowText(model.separator, columnCount),
    ...model.rows.map((row) => rowText(row, columnCount)),
  ].join('\n');
}

export function appendRow(model: TableModel): TableModel {
  return { ...model, rows: [...model.rows, model.header.map(() => '')] };
}

export function removeLastRow(model: TableModel): TableModel {
  return model.rows.length === 0 ? model : { ...model, rows: model.rows.slice(0, -1) };
}

function pushColumn(cells: string[], columnCount: number): string[] {
  const padded = cells.slice();
  while (padded.length < columnCount) padded.push('');
  padded.push('');
  return padded;
}

export function appendColumn(model: TableModel): TableModel {
  const columnCount = Math.max(model.header.length, 1);
  return {
    header: pushColumn(model.header, columnCount),
    separator: pushColumn(model.separator, columnCount),
    rows: model.rows.map((row) => pushColumn(row, columnCount)),
  };
}

export function removeLastColumn(model: TableModel): TableModel {
  if (model.header.length <= 1) return model;
  return {
    header: model.header.slice(0, -1),
    separator: model.separator.slice(0, -1),
    rows: model.rows.map((row) => row.slice(0, -1)),
  };
}
