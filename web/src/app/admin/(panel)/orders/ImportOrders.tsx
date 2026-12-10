'use client';
import { useEffect, useMemo, useState } from 'react';
import { api, bdt } from '../../_lib';

type Field = { key: string; label: string; required: boolean };
type Preview = { source: 'google_sheet' | 'csv'; sheet_id: string | null; via: string; headers: string[]; rows: string[][]; first_row_no: number; mapping: Record<string, number> };
type Result = {
  total: number; ready: number; duplicates: number; invalid: number; unmatched_books: string[]; imported?: number;
  errors: { row: number; errors: string[] }[];
  sample?: { row: number; full_name: string; phone: string; book_title: string; quantity: number; format: string; total_minor: number; paid_minor: number; book_matched: boolean }[];
};

/** 3-step import: connect (private sheet / public link / CSV file) → match columns → check & import. */
export default function ImportOrders({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [cfg, setCfg] = useState<{ service_account: string | null; fields: Field[]; max_rows: number } | null>(null);
  const [method, setMethod] = useState<'private' | 'public' | 'csv'>('private');
  const [url, setUrl] = useState('');
  const [headerRow, setHeaderRow] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [defFormat, setDefFormat] = useState('print');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/api/admin/orders/import').then((c) => { setCfg(c); if (!c.service_account) setMethod('csv'); }).catch((e) => setErr(e.message));
  }, []);

  async function run<T>(label: string, fn: () => Promise<T>) {
    setBusy(label); setErr('');
    try { return await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }

  const load = () => run('load', async () => {
    let body: Record<string, unknown> = { action: 'preview', header_row: headerRow };
    if (method === 'csv') {
      if (!file) throw new Error('Choose a CSV file');
      if (file.size > 5 * 1024 * 1024) throw new Error('File too large (max 5 MB)');
      body.csv = await file.text();
    } else body = { ...body, sheet_url: url, mode: method };
    const p = await api<Preview>('/api/admin/orders/import', { method: 'POST', json: body });
    setPreview(p); setMapping(p.mapping); setResult(null);
  });

  const runBody = (action: 'validate' | 'commit') => ({
    action, source: preview!.source, sheet_id: preview!.sheet_id, rows: preview!.rows, first_row_no: preview!.first_row_no, mapping,
    ...(mapping.format === undefined ? { default_format: defFormat } : {}),
  });
  const check = () => run('check', async () => setResult(await api<Result>('/api/admin/orders/import', { method: 'POST', json: runBody('validate') })));
  const commit = () => run('commit', async () => {
    if (!confirm(`Import ${result?.ready} new orders? Duplicates and invalid rows are skipped.`)) return;
    const r = await api<Result>('/api/admin/orders/import', { method: 'POST', json: runBody('commit') });
    setResult(r); onDone();
  });

  const missing = useMemo(() => cfg?.fields.filter((f) => f.required && mapping[f.key] === undefined) ?? [], [cfg, mapping]);
  const setMap = (key: string, v: string) => {
    setResult(null);
    setMapping((m) => {
      const n = { ...m };
      if (v === '') delete n[key];
      else { for (const k of Object.keys(n)) if (n[k] === Number(v)) delete n[k]; n[key] = Number(v); }
      return n;
    });
  };

  return (
    <div className="card space-y-4 p-4 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg font-bold">Import orders from Google Sheets</h2>
        <button className="text-stone-500 hover:text-stone-900" onClick={onClose} aria-label="Close">✕</button>
      </div>

      {/* Step 1: connect */}
      <section className="space-y-2">
        <h3 className="font-semibold">1. Choose how to share the data</h3>
        <div className="grid gap-2 md:grid-cols-3">
          {([
            ['private', '🔒 Private sheet (recommended)', 'Sheet stays private. Share it as Viewer with our read-only service account.'],
            ['public', '🔗 Anyone-with-link sheet', 'Quick, but anyone who has the link can read customer data. Turn sharing off after import.'],
            ['csv', '📄 Upload CSV file', 'File > Download > CSV in Google Sheets. Nothing is shared with Google access at all.'],
          ] as const).map(([k, title, desc]) => (
            <button key={k} type="button" onClick={() => { setMethod(k); setPreview(null); setResult(null); }} disabled={k === 'private' && !cfg?.service_account}
              className={`rounded-lg border p-3 text-left disabled:opacity-50 ${method === k ? 'border-brand ring-1 ring-brand' : 'hover:border-brand'}`}>
              <div className="font-medium">{title}</div>
              <div className="text-xs text-stone-500">{k === 'private' && !cfg?.service_account ? 'Not configured: set GOOGLE_SA_EMAIL and GOOGLE_SA_PRIVATE_KEY on the server.' : desc}</div>
            </button>
          ))}
        </div>
        {method === 'private' && cfg?.service_account && (
          <p className="rounded bg-sky-50 p-2 text-xs text-sky-900">
            In Google Sheets click <b>Share</b>, add <code className="select-all font-mono">{cfg.service_account}</code>{' '}
            <button className="underline" onClick={() => navigator.clipboard.writeText(cfg.service_account!)}>copy</button> as <b>Viewer</b> (untick “Notify”). Access is read-only and you can remove it any time.
          </p>
        )}
        {method === 'public' && <p className="rounded bg-amber-50 p-2 text-xs text-amber-900">⚠️ Sheet must be “Anyone with the link: Viewer”. It contains phone numbers and addresses, so switch sharing back to “Restricted” after importing.</p>}
        <div className="flex flex-wrap items-end gap-2">
          {method === 'csv'
            ? <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
            : <input className="min-w-[320px] flex-1 rounded border px-2 py-1" placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0" value={url} onChange={(e) => setUrl(e.target.value)} />}
          <label className="text-xs">Header row <input type="number" min={1} max={50} value={headerRow} onChange={(e) => setHeaderRow(Number(e.target.value) || 1)} className="ml-1 w-14 rounded border px-1" /></label>
          <button className="btn text-sm" disabled={!!busy || (method === 'csv' ? !file : !url)} onClick={load}>{busy === 'load' ? 'Loading…' : 'Load sheet'}</button>
        </div>
        <p className="text-xs text-stone-500">Tip: the tab in your link (gid) is the one imported. Max {cfg?.max_rows ?? 2000} rows per import.</p>
      </section>

      {/* Step 2: map */}
      {preview && cfg && (
        <section className="space-y-2">
          <h3 className="font-semibold">2. Match columns <span className="font-normal text-stone-500">({preview.rows.length} rows, via {preview.via.replace('_', ' ')})</span></h3>
          <div className="grid gap-2 md:grid-cols-3">
            {cfg.fields.map((f) => {
              const col = mapping[f.key];
              const sample = col !== undefined ? preview.rows.find((r) => (r[col] ?? '').trim())?.[col] : undefined;
              return (
                <label key={f.key} className="block rounded border bg-white p-2 dark:bg-stone-900">
                  <div className="text-xs font-medium">{f.label}{f.required && <span className="text-red-600"> *</span>}</div>
                  <select className={`mt-1 w-full rounded border px-1 py-0.5 ${f.required && col === undefined ? 'border-red-400' : ''}`} value={col ?? ''} onChange={(e) => setMap(f.key, e.target.value)}>
                    <option value="">— not in sheet —</option>
                    {preview.headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                  </select>
                  {sample && <div className="mt-1 truncate text-xs text-stone-500">e.g. {sample}</div>}
                </label>
              );
            })}
          </div>
          {mapping.format === undefined && (
            <label className="block text-xs">No format column, treat every order as{' '}
              <select value={defFormat} onChange={(e) => setDefFormat(e.target.value)} className="rounded border px-1"><option value="print">Print</option><option value="ebook">eBook</option><option value="both">Both</option></select>
            </label>
          )}
          <p className="text-xs text-stone-500">Price: “Total” column if mapped, otherwise the book’s price × quantity when the book title matches a book in the catalogue.</p>
          <button className="btn-outline text-sm" disabled={!!busy || missing.length > 0} onClick={check}>{busy === 'check' ? 'Checking…' : missing.length ? `Map: ${missing.map((m) => m.label).join(', ')}` : 'Check data'}</button>
        </section>
      )}

      {/* Step 3: check + import */}
      {result && (
        <section className="space-y-2">
          <h3 className="font-semibold">3. {result.imported !== undefined ? 'Done' : 'Review and import'}</h3>
          <div className="flex flex-wrap gap-2">
            <span className="badge bg-emerald-100 text-emerald-800">{result.imported !== undefined ? `${result.imported} imported` : `${result.ready} ready`}</span>
            <span className="badge bg-stone-100 text-stone-700">{result.duplicates} already imported / duplicate</span>
            <span className="badge bg-red-100 text-red-800">{result.invalid} invalid</span>
          </div>
          {result.unmatched_books.length > 0 && <p className="text-xs text-amber-800">Books not found in catalogue (imported without price link): {result.unmatched_books.join(', ')}</p>}
          {result.sample && result.sample.length > 0 && result.imported === undefined && (
            <div className="overflow-x-auto"><table className="w-full text-xs">
              <thead><tr className="text-left text-stone-500"><th>Row</th><th>Name</th><th>Phone</th><th>Book</th><th>Qty</th><th>Format</th><th>Total</th><th>Paid</th></tr></thead>
              <tbody>{result.sample.map((s) => (
                <tr key={s.row} className="border-t"><td>{s.row}</td><td>{s.full_name}</td><td>{s.phone}</td><td>{s.book_title}{!s.book_matched && ' ⚠️'}</td><td>{s.quantity}</td><td>{s.format}</td><td>{bdt(s.total_minor)}</td><td>{bdt(s.paid_minor)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
          {result.errors.length > 0 && (
            <details className="rounded bg-red-50 p-2 text-xs text-red-900"><summary>Rows that will be skipped ({result.invalid})</summary>
              <ul className="mt-1 max-h-40 overflow-auto">{result.errors.map((e) => <li key={e.row}>Row {e.row}: {e.errors.join('; ')}</li>)}</ul>
            </details>
          )}
          {result.imported === undefined
            ? <button className="btn text-sm" disabled={!!busy || result.ready === 0} onClick={commit}>{busy === 'commit' ? 'Importing…' : `Import ${result.ready} orders`}</button>
            : <button className="btn-outline text-sm" onClick={onClose}>Close</button>}
        </section>
      )}
      {err && <p className="text-red-600">{err}</p>}
    </div>
  );
}
