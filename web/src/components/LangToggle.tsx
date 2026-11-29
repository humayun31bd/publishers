'use client';
import { useRouter } from 'next/navigation';
import type { Lang } from '@/lib/i18n';

/** বাংলা / English switch. Stores the choice in a cookie and re-renders server pages. */
export default function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const next: Lang = lang === 'bn' ? 'en' : 'bn';
  return (
    <button
      type="button"
      className="rounded-full border px-3 py-1 text-xs font-semibold"
      aria-label="Change language"
      onClick={() => {
        document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.lang = next;
        (window as unknown as { ArggSupport?: { setLang?: (l: string) => void } }).ArggSupport?.setLang?.(next);
        router.refresh();
      }}
    >
      {lang === 'bn' ? 'English' : 'বাংলা'}
    </button>
  );
}
