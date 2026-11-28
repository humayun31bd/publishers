'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

type Toc = { id: string; title: string; page_start: number; page_count: number }[];
type Page = { page: number; text: string; chapterTitle: string; chapterId: string; isChapterStart: boolean };

const W = 600, H = 860;

/** Draws text to canvas (no selectable DOM text) with a tiled forensic watermark. */
function drawPage(c: HTMLCanvasElement, p: Page | null, watermark: string, locked: string | null) {
  const dpr = window.devicePixelRatio || 1;
  c.width = W * dpr; c.height = H * dpr;
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#fffdf7'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2b2b2b';
  if (locked || !p) {
    ctx.font = '22px Georgia, "Noto Serif Bengali", serif'; ctx.textAlign = 'center';
    ctx.fillText(locked ?? 'Loading…', W / 2, H / 2);
    return;
  }
  let y = 70;
  ctx.textAlign = 'left';
  if (p.isChapterStart) {
    ctx.font = 'bold 28px Georgia, "Noto Serif Bengali", serif';
    ctx.fillText(p.chapterTitle, 50, y); y += 50;
  } else {
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#999'; ctx.fillText(p.chapterTitle, 50, 40); ctx.fillStyle = '#2b2b2b';
  }
  ctx.font = '19px Georgia, "Noto Serif Bengali", serif';
  const maxW = W - 100, lh = 31;
  for (const para of p.text.split('\n')) {
    const words = para.split(/(\s+)/);
    let line = '';
    for (const w of words) {
      const t = line + w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line.trim(), 50, y); y += lh; line = w.trimStart(); }
      else line = t;
    }
    if (line.trim()) { ctx.fillText(line.trim(), 50, y); y += lh; }
    y += 8;
    if (y > H - 60) break;
  }
  ctx.font = '13px sans-serif'; ctx.fillStyle = '#888'; ctx.textAlign = 'center';
  ctx.fillText(String(p.page + 1), W / 2, H - 25);
  // watermark
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#0f5132'; ctx.font = '16px sans-serif';
  ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 6);
  for (let yy = -H; yy < H; yy += 120) for (let xx = -W; xx < W; xx += 320) ctx.fillText(watermark, xx, yy);
  ctx.restore();
}

export default function FlipReader(props: { bookId: string; slug: string; title: string; pageCount: number; previewPages: number; toc: Toc; loggedIn: boolean }) {
  const { bookId, pageCount, previewPages, toc } = props;
  const [page, setPage] = useState(0);
  const [anim, setAnim] = useState<'' | 'turn-next' | 'turn-prev'>('');
  const [hidden, setHidden] = useState(false);
  const [locked, setLocked] = useState<string | null>(null);
  const [showToc, setShowToc] = useState(false);
  const session = useRef<{ token: string | null; exp: number; watermark: string; ok: boolean }>({ token: null, exp: 0, watermark: '', ok: false });
  const front = useRef<HTMLCanvasElement>(null);
  const cache = useRef(new Map<number, Page>());

  const ensureSession = useCallback(async () => {
    if (session.current.exp - 30 > Date.now() / 1000 || (!props.loggedIn && session.current.watermark)) return session.current;
    const r = await fetch(`/api/reader/${bookId}/session`, { method: 'POST' });
    const j = await r.json();
    session.current = { token: j.token, exp: j.exp ?? 0, watermark: j.watermark, ok: j.access?.ok };
    return session.current;
  }, [bookId, props.loggedIn]);

  const fetchPage = useCallback(async (n: number): Promise<Page | string> => {
    if (cache.current.has(n)) return cache.current.get(n)!;
    const s = await ensureSession();
    const r = await fetch(`/api/reader/${bookId}/page/${n}`, { headers: s.token ? { 'x-reader-token': s.token } : {}, cache: 'no-store' });
    if (r.status === 402) return props.loggedIn ? 'Purchase this book to continue reading' : 'Login & purchase to continue';
    if (!r.ok) return (await r.json()).error ?? 'Error';
    const p = (await r.json()) as Page;
    if (cache.current.size > 6) cache.current.delete(cache.current.keys().next().value!);
    cache.current.set(n, p);
    return p;
  }, [bookId, ensureSession, props.loggedIn]);

  useEffect(() => {
    let live = true;
    (async () => {
      const res = await fetchPage(page);
      if (!live || !front.current) return;
      const lockedMsg = typeof res === 'string' ? res : null;
      setLocked(lockedMsg);
      drawPage(front.current, typeof res === 'string' ? null : res, session.current.watermark || 'ARGG', lockedMsg);
    })();
    return () => { live = false; };
  }, [page, fetchPage]);

  const go = useCallback((d: 1 | -1) => {
    const n = page + d;
    if (n < 0 || n >= pageCount || anim) return;
    setAnim(d > 0 ? 'turn-next' : 'turn-prev');
    setTimeout(() => { setPage(n); setAnim(''); }, 450);
  }, [page, pageCount, anim]);

  // Anti-copy / anti-capture guards
  useEffect(() => {
    const block = (e: Event) => e.preventDefault();
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'PrintScreen') { navigator.clipboard?.writeText('').catch(() => {}); setHidden(true); setTimeout(() => setHidden(false), 1500); }
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'c', 'a', 'u'].includes(k)) e.preventDefault();
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 's', '3', '4', '5'].includes(k)) e.preventDefault();
      if (k === 'arrowright') go(1);
      if (k === 'arrowleft') go(-1);
    };
    const vis = () => setHidden(document.hidden);
    const blur = () => setHidden(true);
    const focus = () => setHidden(false);
    document.addEventListener('contextmenu', block);
    document.addEventListener('copy', block);
    document.addEventListener('cut', block);
    document.addEventListener('dragstart', block);
    document.addEventListener('selectstart', block);
    document.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    window.addEventListener('beforeprint', blur);
    return () => {
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('copy', block);
      document.removeEventListener('cut', block);
      document.removeEventListener('dragstart', block);
      document.removeEventListener('selectstart', block);
      document.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      window.removeEventListener('beforeprint', blur);
    };
  }, [go]);

  // swipe
  const touchX = useRef(0);
  const chapter = [...toc].reverse().find((c) => page >= c.page_start);

  return (
    <div className="protected fixed inset-0 z-50 flex flex-col bg-stone-800">
      <div className="flex items-center gap-3 bg-stone-900 px-4 py-2 text-sm text-white">
        <Link href={`/books/${props.slug}`} className="opacity-80">← Back</Link>
        <div className="truncate font-serif">{props.title}</div>
        <button className="ml-auto opacity-80" onClick={() => setShowToc(!showToc)}>Contents</button>
        {chapter && <Link href={`/books/${props.slug}/chapters/${chapter.id}`} className="opacity-80">💬 Comments</Link>}
      </div>
      {showToc && (
        <div className="absolute left-0 top-10 z-10 max-h-[70vh] w-72 overflow-y-auto bg-white p-2 shadow-xl">
          {toc.map((c) => (
            <button key={c.id} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-stone-100" onClick={() => { setPage(c.page_start); setShowToc(false); }}>
              {c.title} <span className="text-stone-400">p.{c.page_start + 1}</span>
            </button>
          ))}
        </div>
      )}
      <div
        className="book flex flex-1 items-center justify-center overflow-hidden p-3"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}
      >
        <button className="absolute left-0 top-1/2 z-10 hidden h-24 w-12 -translate-y-1/2 text-4xl text-white/60 md:block" onClick={() => go(-1)}>‹</button>
        <div className={`leaf page-paper relative rounded-r-md shadow-2xl ${anim} ${hidden ? 'blurred' : ''}`} style={{ height: 'min(86vh, 860px)', aspectRatio: `${W}/${H}` }} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); go(e.clientX - r.left > r.width / 2 ? 1 : -1); }}>
          <canvas ref={front} className="h-full w-full" />
        </div>
        <button className="absolute right-0 top-1/2 z-10 hidden h-24 w-12 -translate-y-1/2 text-4xl text-white/60 md:block" onClick={() => go(1)}>›</button>
      </div>
      <div className="flex items-center gap-3 bg-stone-900 px-4 py-2 text-xs text-white">
        <span>{page + 1} / {pageCount}</span>
        <input type="range" min={0} max={Math.max(pageCount - 1, 0)} value={page} onChange={(e) => setPage(+e.target.value)} className="flex-1 accent-emerald-500" />
        {locked && <Link href={`/books/${props.slug}`} className="rounded bg-emerald-600 px-3 py-1">Buy</Link>}
        {!locked && page < previewPages && <span className="opacity-60">Preview</span>}
        <span className="opacity-60">🔏 Signed</span>
      </div>
    </div>
  );
}
