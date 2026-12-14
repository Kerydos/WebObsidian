import { describe, expect, it } from 'vitest';
import {
  appendColumn,
  appendRow,
  buildTableText,
  parseTableText,
  removeLastColumn,
  removeLastRow,
} from './tableEdit';

const sample = `| 이름 | 설명 |
| --- | :---: |
| 가 | 첫 행 |
| 나 | 둘째 행 |`;

describe('parseTableText', () => {
  it('parses header, separator, and body rows', () => {
    const model = parseTableText(sample);
    expect(model?.header).toEqual(['이름', '설명']);
    expect(model?.separator).toEqual(['---', ':---:']);
    expect(model?.rows).toEqual([['가', '첫 행'], ['나', '둘째 행']]);
  });

  it('keeps escaped pipes inside cells', () => {
    const model = parseTableText('| a | b |\n| --- | --- |\n| x \\| y | z |');
    expect(model?.rows).toEqual([['x \\| y', 'z']]);
  });

  it('returns null for text that is not a table', () => {
    expect(parseTableText('그냥 문장')).toBeNull();
    expect(parseTableText('| 헤더 |')).toBeNull();
    expect(parseTableText('| a | b |\n| 아닌 구분 |')).toBeNull();
  });
});

describe('buildTableText', () => {
  it('round-trips a parsed table', () => {
    const model = parseTableText(sample);
    expect(buildTableText(model!)).toBe(sample);
  });

  it('pads short rows to the column count', () => {
    const model = parseTableText('| a | b | c |\n| --- | --- | --- |\n| 1 | | |');
    expect(buildTableText(model!)).toBe('| a | b | c |\n| --- | --- | --- |\n| 1 |  |  |');
  });
});

describe('row operations', () => {
  it('appends an empty row with the header column count', () => {
    const model = parseTableText(sample)!;
    const next = buildTableText(appendRow(model));
    expect(next.endsWith('|  |  |')).toBe(true);
    expect(next.split('\n')).toHaveLength(5);
  });

  it('removes the last body row and keeps header and separator', () => {
    const model = parseTableText(sample)!;
    const next = buildTableText(removeLastRow(model));
    expect(next.split('\n')).toHaveLength(3);
    expect(next).toContain('| --- |');
  });

  it('keeps the model unchanged when there is no body row', () => {
    const text = '| a | b |\n| --- | --- |';
    const model = parseTableText(text)!;
    expect(buildTableText(removeLastRow(model))).toBe(text);
  });
});

describe('column operations', () => {
  it('appends an empty column to every row', () => {
    const model = parseTableText(sample)!;
    const next = buildTableText(appendColumn(model));
    expect(next).toContain('| 이름 | 설명 |  |');
    expect(next).toContain('| --- | :---: |  |');
  });

  it('removes the last column while keeping at least one', () => {
    const model = parseTableText(sample)!;
    const next = buildTableText(removeLastColumn(model));
    expect(next).toBe('| 이름 |\n| --- |\n| 가 |\n| 나 |');
  });

  it('never removes the final column', () => {
    const text = '| a |\n| --- |\n| 1 |';
    const model = parseTableText(text)!;
    expect(buildTableText(removeLastColumn(model))).toBe(text);
  });
});
