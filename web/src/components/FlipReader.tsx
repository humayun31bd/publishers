'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

type Toc = { id: string; title: string; page_start: number; page_count: number }[];
type Page = { page: number; text: string; chapterTitle: string; chapterId: string; isChapterStart: boolean; image?: string; img?: HTMLImageElement };

const W = 600, H = 860;

/** Draws text to canvas (no selectable DOM text) with a tiled forensic watermark. */
function drawPage(c: HTMLCanvasElement, p: Page | null, watermark: string, locked: string | null, scale = 1) {
  const dpr = (window.devicePixelRatio || 1) * Math.min(scale, 4);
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
  if (p.img) {
    // Image page (pre-rendered chapter page): fit inside the leaf, keep aspect ratio.
    const s = Math.min(W / p.img.naturalWidth, H / p.img.naturalHeight);
    const iw = p.img.naturalWidth * s, ih = p.img.naturalHeight * s;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(p.img, (W - iw) / 2, (H - ih) / 2, iw, ih);
  } else {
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
  }
  ctx.font = '13px sans-serif'; ctx.fillStyle = '#888'; ctx.textAlign = 'center';
  if (!p.img) ctx.fillText(String(p.page + 1), W / 2, H - 25);
  // watermark
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#0f5132'; ctx.font = '16px sans-serif';
  ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 6);
  for (let yy = -H; yy < H; yy += 120) for (let xx = -W; xx < W; xx += 320) ctx.fillText(watermark, xx, yy);
  ctx.restore();
}

export default function FlipReader(props: { bookId: string; slug: string; title: string; pageCount: number; previewPages: number; toc: Toc; loggedIn: boolean; free?: boolean; initialPage?: number }) {
  const { bookId, pageCount, toc } = props;
  const previewPages = props.free ? 0 : props.previewPages;
  const [page, setPage] = useState(props.initialPage ?? 0);
  const [anim, setAnim] = useState<'' | 'turn-next' | 'turn-prev'>('');
  const [hidden, setHidden] = useState(false);
  const [locked, setLocked] = useState<string | null>(null);
  const [showToc, setShowToc] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState<'page' | 'width'>('page');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [isFs, setIsFs] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const lastPage = useRef<Page | string | null>(null);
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
    if (p.image) {
      const img = new Image();
      img.src = p.image;
      await img.decode().catch(() => undefined);
      p.img = img;
      p.image = undefined;
    }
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
      lastPage.current = res;
      setLocked(lockedMsg);
      drawPage(front.current, typeof res === 'string' ? null : res, session.current.watermark || 'ARGG', lockedMsg, zoomRef.current * baseScale.current);
    })();
    return () => { live = false; };
  }, [page, fetchPage]);

  // Fit: measure available stage size
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    const fs = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    return () => { ro.disconnect(); document.removeEventListener('fullscreenchange', fs); };
  }, []);
  const fitH = box.w && box.h ? (fit === 'page' ? Math.min(box.h, (box.w * H) / W) : (box.w * H) / W) : 0;
  const pageH = Math.round(fitH * zoom);
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const baseScale = useRef(1); baseScale.current = fitH ? fitH / H : 1;
  // Re-render canvas crisp at new size
  useEffect(() => {
    const t = setTimeout(() => {
      const res = lastPage.current;
      if (front.current && res) drawPage(front.current, typeof res === 'string' ? null : res, session.current.watermark || 'ARGG', typeof res === 'string' ? res : null, zoom * baseScale.current);
    }, 120);
    return () => clearTimeout(t);
  }, [zoom, pageH]);

  const clampZoom = (z: number) => Math.min(4, Math.max(1, Math.round(z * 100) / 100));
  const zoomBy = (f: number) => setZoom((z) => clampZoom(z * f));
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else root.current?.requestFullscreen?.().catch(() => {});
  };
  // Ctrl + wheel zoom (also blocks browser page zoom inside reader)
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); } };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  // pinch zoom
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const dist = (t: React.TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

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
      if (k === '+' || k === '=') zoomBy(1.25);
      if (k === '-') zoomBy(0.8);
      if (k === '0') setZoom(1);
      if (k === 'f') toggleFs();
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
    <div ref={root} className="protected fixed inset-0 z-50 flex flex-col bg-stone-800">
      <div className="flex items-center gap-3 bg-stone-900 px-4 py-2 text-sm text-white">
        <Link href={`/books/${props.slug}`} className="opacity-80">← Back</Link>
        <div className="hidden truncate font-serif sm:block">{props.title}</div>
        <div className="ml-auto flex items-center gap-1">
          <button className="rounded px-2 py-1 hover:bg-white/10" title="Zoom out (-)" onClick={() => zoomBy(0.8)} disabled={zoom <= 1}>−</button>
          <button className="w-12 rounded px-1 py-1 text-xs tabular-nums hover:bg-white/10" title="Reset zoom (0)" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <button className="rounded px-2 py-1 hover:bg-white/10" title="Zoom in (+)" onClick={() => zoomBy(1.25)} disabled={zoom >= 4}>+</button>
          <button className="rounded px-2 py-1 text-xs hover:bg-white/10" title="Fit page / fit width" onClick={() => { setFit(fit === 'page' ? 'width' : 'page'); setZoom(1); }}>{fit === 'page' ? '↔ Width' : '↕ Page'}</button>
          <button className="rounded px-2 py-1 hover:bg-white/10" title="Full screen (F)" onClick={toggleFs}>{isFs ? '🗗' : '⛶'}</button>
        </div>
        <button className="opacity-80" onClick={() => setShowToc(!showToc)}>Contents</button>
        {chapter && <Link href={`/books/${props.slug}/chapters/${chapter.id}`} className="opacity-80">💬</Link>}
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
        ref={stage}
        className={`book relative flex-1 ${zoom > 1 || fit === 'width' ? 'overflow-auto' : 'overflow-hidden'} p-2`}
        style={{ touchAction: zoom > 1 ? 'pan-x pan-y' : 'pan-y' }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) pinch.current = { d: dist(e.touches), z: zoom };
          else touchX.current = e.touches[0].clientX;
        }}
        onTouchMove={(e) => { if (e.touches.length === 2 && pinch.current) setZoom(clampZoom(pinch.current.z * (dist(e.touches) / pinch.current.d))); }}
        onTouchEnd={(e) => {
          if (pinch.current) { if (e.touches.length < 2) pinch.current = null; return; }
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (zoom === 1 && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
        onDoubleClick={() => setZoom(zoom > 1 ? 1 : 2)}
      >
        <div className="flex min-h-full min-w-full items-center justify-center" style={{ width: pageH ? Math.max(box.w, (pageH * W) / H) : undefined }}>
          <div className={`leaf page-paper relative shrink-0 rounded-r-md shadow-2xl ${anim} ${hidden ? 'blurred' : ''}`} style={{ height: pageH || 'min(86vh, 860px)', width: pageH ? (pageH * W) / H : undefined, aspectRatio: `${W}/${H}` }} onClick={(e) => { if (zoom > 1) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); go(e.clientX - r.left > r.width / 2 ? 1 : -1); }}>
            <canvas ref={front} className="h-full w-full" />
          </div>
        </div>
      </div>
      <button className="absolute left-0 top-1/2 z-10 hidden h-24 w-12 -translate-y-1/2 text-4xl text-white/60 md:block" onClick={() => go(-1)}>‹</button>
      <button className="absolute right-0 top-1/2 z-10 hidden h-24 w-12 -translate-y-1/2 text-4xl text-white/60 md:block" onClick={() => go(1)}>›</button>
      <div className="flex items-center gap-3 bg-stone-900 px-4 py-2 text-xs text-white">
        <span>{page + 1} / {pageCount}</span>
        <input type="range" min={0} max={Math.max(pageCount - 1, 0)} value={page} onChange={(e) => setPage(+e.target.value)} className="flex-1 accent-emerald-500" />
        {locked && <Link href={`/books/${props.slug}`} className="rounded bg-emerald-600 px-3 py-1">Buy</Link>}
        {!locked && props.free && <span className="rounded bg-emerald-700/60 px-2 py-0.5">Free · full book</span>}
        {!locked && !props.free && page < previewPages && <span className="opacity-60">Preview</span>}
        <span className="opacity-60">🔏 Signed</span>
      </div>
    </div>
  );
}
