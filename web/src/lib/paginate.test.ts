import { describe, expect, it } from 'vitest';
import { normalizeBangla, splitChapters } from './paginate';

describe('normalizeBangla', () => {
  it('rejoins split vowel signs and conjuncts from PDF extraction', () => {
    expect(normalizeBangla('ক োন ো')).toBe('কোনো');
    expect(normalizeBangla('সার্ বভ ৌমত্ব')).toBe('সার্বভৌমত্ব');
  });
  it('keeps normal word spaces', () => {
    expect(normalizeBangla('আমার সোনার বাংলা')).toBe('আমার সোনার বাংলা');
  });
});

describe('splitChapters', () => {
  it('merges repeated running headers of the same chapter number', () => {
    const t = 'অধ্যায় ২৬ | কিউআর কোড\nপ্রথম পাতা।\n\nঅধ্যায় ২৬ | কিউআর কোড\nদ্বিতীয় পাতা।';
    const ch = splitChapters(t);
    expect(ch).toHaveLength(1);
    expect(ch[0].title).toBe('অধ্যায় ২৬: কিউআর কোড');
    expect(ch[0].body).toContain('দ্বিতীয় পাতা');
  });
  it('uses the next short line as title for a bare chapter number', () => {
    const ch = splitChapters('অধ্যায় ২৪\nস্বতন্ত্রের নেতৃত্ব\nবডি টেক্সট এখানে।');
    expect(ch[0].title).toBe('অধ্যায় ২৪: স্বতন্ত্রের নেতৃত্ব');
    expect(ch[0].body).toBe('বডি টেক্সট এখানে।');
  });
  it('ignores sentences that merely start with the word chapter', () => {
    const ch = splitChapters('অধ্যায় ২১: নিরাপত্তা\nটেক্সট\nঅধ্যায় ১৩ ও ১৪-এর জ্বালানি নীতি এখানে আলোচিত হয়েছে।\nআরও');
    expect(ch).toHaveLength(1);
  });
  it('splits distinct chapters', () => {
    const ch = splitChapters('Chapter 1: A\nx\nChapter 2: B\ny');
    expect(ch.map((c) => c.title)).toEqual(['Chapter 1: A', 'Chapter 2: B']);
  });
});
