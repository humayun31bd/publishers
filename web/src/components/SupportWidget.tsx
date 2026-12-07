'use client';
import { useEffect } from 'react';
import type { Lang } from '@/lib/i18n';
import { t } from '@/lib/i18n';

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_URL || 'https://support.arggbd.com';
const PROJECT = 'publisher';

/**
 * Shared ARGG support center (support.arggbd.com): 24/7 AI chat with spoken replies,
 * AI voice call, video call/conference with agents and human handoff, same team for every arggbd.com project.
 * API calls are proxied same-origin (see next.config rewrites); call/video pages open on support.arggbd.com.
 */
export default function SupportWidget({ lang }: { lang: Lang }) {
  useEffect(() => {
    const w = window as unknown as { ArggSupport?: { setLang?: (l: string) => void } };
    if (document.getElementById('argg-support-widget')) { w.ArggSupport?.setLang?.(lang); return; }
    const s = document.createElement('script');
    s.id = 'argg-support-widget';
    // Talk to support.arggbd.com directly so chat, voice (WebSocket), call and video all work.
    s.src = `${SUPPORT}/widget.js?v=20261207`; // bump to refresh browser caches after widget updates
    s.async = true;
    s.setAttribute('data-api-url', SUPPORT);
    s.setAttribute('data-support-url', SUPPORT);
    s.setAttribute('data-assistant-id', PROJECT);
    s.setAttribute('data-lang', lang);
    s.setAttribute('data-voice-lang', 'bn-BD');
    s.setAttribute('data-auto-open', 'true'); // chat window opens by itself on page load
    s.setAttribute('data-auto-voice', 'true'); // open chat: greet by voice in Bangla, then listen
    s.setAttribute('data-primary-color', '#7c2d12');
    document.body.appendChild(s);
  }, [lang]);
  return null;
}

export function SupportLinks({ lang }: { lang: Lang }) {
  const q = `project=${PROJECT}&lang=bn`; // voice support is Bangla by default
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      <button type="button" className="btn" onClick={() => (document.querySelector('#customer-support-ai-root') as HTMLElement | null)?.shadowRoot?.querySelector<HTMLElement>('.widget-launcher, [class*=launcher]')?.click()}>
        {t(lang, 'chatSupport')}
      </button>
      <a className="btn" href={`${SUPPORT}/voice?${q}`} target="_blank" rel="noopener">{t(lang, 'callSupport')}</a>
      <a className="btn" href={`${SUPPORT}/meet`} target="_blank" rel="noopener">{t(lang, 'videoSupport')}</a>
      <a className="btn" href="mailto:support@arggbd.com">{t(lang, 'email')}</a>
    </div>
  );
}
