import { describe, expect, it } from 'vitest';
import { toCsv } from '../src/lib/csv';

describe('toCsv', () => {
  it('escapes commas, quotes and newlines', () => {
    const csv = toCsv(
      ['a', 'b'],
      [
        ['x,y', 'he said "hi"'],
        ['line1\nline2', 'plain'],
      ],
    );
    expect(csv).toContain('"x,y"');
    expect(csv).toContain('"he said ""hi"""');
    expect(csv).toContain('"line1\nline2"');
  });

  it('prepends a UTF-8 BOM', () => {
    expect(toCsv(['a'], [['1']]).charCodeAt(0)).toBe(0xfeff);
  });
});
