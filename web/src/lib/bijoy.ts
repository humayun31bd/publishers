import { bijoyToUnicode, detectEncoding } from '@kovapdf/bijoy-unicode';

/**
 * Converts legacy Bijoy (SutonnyMJ ANSI) Bangla to Unicode, paragraph by paragraph.
 * Only paragraphs detected as Bijoy are converted, so English and existing Unicode stay untouched.
 */
export function autoBijoyToUnicode(text: string): { text: string; converted: number } {
  let converted = 0;
  const out = text.split(/(\r?\n)/).map((part) => {
    if (!part.trim() || /^\r?\n$/.test(part)) return part;
    if (detectEncoding(part).kind !== 'bijoy') return part;
    converted++;
    return bijoyToUnicode(part);
  });
  return { text: out.join(''), converted };
}

export { bijoyToUnicode };
