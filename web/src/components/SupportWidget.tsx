'use client';
import { useEffect } from 'react';

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_URL || 'https://support.arggbd.com';

/** Embeds the shared ARGG support assistant (AI chat, human handoff, voice, video) from support.arggbd.com. */
export default function SupportWidget() {
  useEffect(() => {
    if (document.getElementById('argg-support-widget')) return;
    const s = document.createElement('script');
    s.id = 'argg-support-widget';
    s.src = '/support-widget.js';
    s.setAttribute('data-api-url', window.location.origin);
    s.async = true;
    s.setAttribute('data-assistant-id', 'publisher');
    s.setAttribute('data-primary-color', '#7c2d12');
    document.body.appendChild(s);
  }, []);
  return null;
}

export function SupportLinks() {
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      <a className="btn" href={`${SUPPORT}/voice`} target="_blank" rel="noopener">📞 Call support (AI call center)</a>
      <a className="btn" href={`${SUPPORT}/meet`} target="_blank" rel="noopener">🎥 Video support</a>
      <a className="btn" href="mailto:support@arggbd.com">✉️ support@arggbd.com</a>
    </div>
  );
}
