import { describe, expect, it } from 'vitest';
import { cleanRow, normFormat, parseCsv, parseSheetUrl, suggestMapping } from '../src/lib/sheet-import';
describe('sheet import', () => {
  it('parses csv with quotes', () => expect(parseCsv('a,b\r\n"x, y","he said ""hi"""\n')).toEqual([['a','b'],['x, y','he said "hi"']]));
  it('only accepts google sheet urls', () => {
    expect(parseSheetUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit#gid=123')).toEqual({ id: '1AbCdEfGhIjKlMnOpQrStUvWxYz', gid: '123' });
    expect(() => parseSheetUrl('https://evil.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz')).toThrow();
    expect(() => parseSheetUrl('http://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz')).toThrow();
  });
  it('auto matches headers', () => expect(suggestMapping(['Timestamp','Name','Mobile Number','Book Name','Qty','Address'])).toMatchObject({ order_date: 0, full_name: 1, phone: 2, book_title: 3, quantity: 4, address: 5 }));
  it('normalises formats', () => { expect(normFormat('PDF')).toBe('ebook'); expect(normFormat('Hard copy + ebook')).toBe('both'); });
  it('cleans and validates rows', () => {
    const m = { full_name: 0, phone: 1, book_title: 2, total: 3 };
    const ok = cleanRow(['Rahim', '1712345678', 'Vision 2035', '৳1,200 tk'], m, 2, 's');
    expect(ok.ok && ok.row.phone).toBe('01712345678'); expect(ok.ok && ok.row.total_minor).toBe(120000);
    expect(cleanRow(['R', 'abc', '', ''], m, 3, 's').ok).toBe(false);
  });
});
