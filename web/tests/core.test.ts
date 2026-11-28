import { describe, expect, it } from 'vitest';
import { paginate, splitChapters } from '../src/lib/paginate';
import { hashBook, hashChapter, signHash, verifyHash } from '../src/lib/signature';
import { issueReaderToken, verifyReaderToken } from '../src/lib/reader-token';

describe('paginate', () => {
  it('splits long text into pages', () => {
    const text = Array.from({ length: 50 }, (_, i) => `Paragraph ${i} ` + 'x'.repeat(100)).join('\n\n');
    const pages = paginate(text, 500);
    expect(pages.length).toBeGreaterThan(5);
    expect(pages.every((p) => p.length <= 500)).toBe(true);
  });
  it('detects chapters in Bangla and English', () => {
    const ch = splitChapters('Intro\nঅধ্যায় ১\nabc\n\nChapter 2 Rise\ndef');
    expect(ch.map((c) => c.title)).toEqual(['অধ্যায় ১', 'Chapter 2 Rise']);
  });
});

describe('digital signature', () => {
  it('signs and verifies, detects tampering', () => {
    const h = hashBook('b1', [hashChapter('t', ['a', 'b'])]);
    const s = signHash(h);
    expect(verifyHash(h, s)).toBe(true);
    const tampered = hashBook('b1', [hashChapter('t', ['a', 'B'])]);
    expect(verifyHash(tampered, s)).toBe(false);
  });
});

describe('reader token', () => {
  it('binds to user and book', () => {
    const { token } = issueReaderToken('u1', 'b1');
    expect(verifyReaderToken(token, 'u1', 'b1')).toBe(true);
    expect(verifyReaderToken(token, 'u2', 'b1')).toBe(false);
    expect(verifyReaderToken(token, 'u1', 'b2')).toBe(false);
    expect(verifyReaderToken(token + 'x', 'u1', 'b1')).toBe(false);
  });
});
