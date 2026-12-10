'use client';
import { useState } from 'react';
import { api, bdt, useCan, useLoad } from '../../_lib';
import ImportOrders from './ImportOrders';

type Order = {
  id: string; order_code: string; book_title: string; full_name: string; phone: string; email: string | null; quantity: number;
  format: 'print' | 'ebook' | 'both'; district: string | null; address: string | null; note: string | null; status: string;
  payment_status: string; total_minor: number; paid_minor: number; payment_method: string | null; payment_ref: string | null;
  source: string; delivery_status: string; courier: string | null; tracking_code: string | null; tracking_url: string | null;
  courier_status: string | null; cod_minor: number; digital_sent_at: string | null; digital_sent_via: string | null; created_at: string;
};
type List = { orders: Order[]; counts: Record<string, number>; couriers: { steadfast: boolean; redx: boolean } };

const VIEWS: [string, string][] = [
  ['open', 'Open'], ['unpaid', 'Awaiting payment'], ['to_deliver', 'Paid, to deliver'], ['shipping', 'With courier'], ['done', 'Completed'], ['cancelled', 'Cancelled'], ['all', 'All'],
];
const PAY: Record<string, string> = { unpaid: 'bg-red-100 text-red-800', partial: 'bg-amber-100 text-amber-800', paid: 'bg-emerald-100 text-emerald-800', refunded: 'bg-stone-200 text-stone-700' };
const DEL: Record<string, string> = { pending: 'bg-stone-100 text-stone-700', not_required: 'bg-stone-100 text-stone-500', booked: 'bg-sky-100 text-sky-800', in_transit: 'bg-indigo-100 text-indigo-800', delivered: 'bg-emerald-100 text-emerald-800', returned: 'bg-red-100 text-red-800', cancelled: 'bg-stone-200 text-stone-600' };
const FORMAT: Record<string, string> = { print: '📦 Print', ebook: '💻 Digital', both: '📦+💻 Both' };

export default function OrdersPage() {
  const [view, setView] = useState('open');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const { data, error, loading, reload } = useLoad<List>(`/api/admin/orders?view=${view}&q=${encodeURIComponent(query)}`);
  const [open, setOpen] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const can = useCan();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold">Orders</h1>
          <p className="text-sm text-stone-500">Guest orders from “Buy now” and pre-orders. Record payment, ship or send the digital copy, then complete.</p>
        </div>
        <div className="flex items-center gap-3">
          {data && <div className="text-sm">Received total: <b className="text-brand">{bdt(Number(data.counts.received_minor))}</b></div>}
          {can('orders', 'create') && <button className="btn-outline text-sm" onClick={() => setImporting((v) => !v)}>📥 Import from Google Sheet</button>}
        </div>
      </div>

      {importing && <ImportOrders onClose={() => setImporting(false)} onDone={reload} />}

      <div className="flex flex-wrap gap-2">
        {VIEWS.map(([k, label]) => (
          <button key={k} onClick={() => setView(k)} className={`rounded-full border px-3 py-1 text-sm ${view === k ? 'border-brand bg-brand text-white' : 'hover:border-brand'}`}>
            {label}{data && data.counts[k] !== undefined ? ` (${data.counts[k]})` : ''}
          </button>
        ))}
        <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(search); }}>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order #, name, phone, tracking" className="rounded-lg border px-3 py-1 text-sm" />
          <button className="btn-outline text-sm">Search</button>
        </form>
      </div>

      {data && (!data.couriers.steadfast || !data.couriers.redx) && (
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
          Courier API keys: Steadfast {data.couriers.steadfast ? '✓' : '✗ (set STEADFAST_API_KEY / STEADFAST_SECRET_KEY)'} · RedX {data.couriers.redx ? '✓' : '✗ (set REDX_API_TOKEN)'}.
          Without keys you can still ship with any courier by typing the tracking number.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && !data && <p className="text-stone-500">Loading…</p>}

      <div className="card divide-y">
        {data?.orders.length === 0 && <p className="p-6 text-center text-stone-500">No orders here.</p>}
        {data?.orders.map((o) => (
          <div key={o.id}>
            <button className="grid w-full grid-cols-[1fr_auto] gap-2 p-3 text-left hover:bg-stone-50 md:grid-cols-[130px_1fr_130px_150px_150px]" onClick={() => setOpen(open === o.id ? null : o.id)}>
              <div><div className="font-mono font-semibold">{o.order_code}</div><div className="text-xs text-stone-500">{new Date(o.created_at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</div></div>
              <div className="min-w-0"><div className="truncate font-medium">{o.full_name} · {o.phone}</div><div className="truncate text-xs text-stone-500">{o.book_title} × {o.quantity} · {FORMAT[o.format]}</div></div>
              <div className="font-semibold">{bdt(o.total_minor)}</div>
              <div><span className={`badge ${PAY[o.payment_status]}`}>{o.payment_status}{o.payment_status === 'partial' ? ` ${bdt(o.paid_minor)}` : ''}</span></div>
              <div className="flex flex-wrap gap-1">
                {o.status === 'fulfilled' ? <span className="badge bg-emerald-600 text-white">completed</span>
                  : o.status === 'cancelled' ? <span className="badge bg-stone-300">cancelled</span>
                  : <span className={`badge ${DEL[o.delivery_status]}`}>{o.delivery_status.replace('_', ' ')}</span>}
                {o.format !== 'print' && o.digital_sent_at && <span className="badge bg-violet-100 text-violet-800">digital sent</span>}
              </div>
            </button>
            {open === o.id && <OrderPanel order={o} couriers={data.couriers} onChange={reload} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function OrderPanel({ order: o, couriers, onChange }: { order: Order; couriers: List['couriers']; onChange: () => void }) {
  const can = useCan();
  const edit = can('orders', 'update');
  const due = Math.max(0, o.total_minor - o.paid_minor);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [amount, setAmount] = useState(String(due / 100));
  const [method, setMethod] = useState('bkash');
  const [ref, setRef] = useState('');
  const [courier, setCourier] = useState<'steadfast' | 'redx' | 'manual'>(couriers.steadfast ? 'steadfast' : couriers.redx ? 'redx' : 'manual');
  const [cod, setCod] = useState(String(due / 100));
  const [weight, setWeight] = useState('500');
  const [manualName, setManualName] = useState('Pathao');
  const [manualTrack, setManualTrack] = useState('');
  const [areas, setAreas] = useState<{ id: number; name: string }[]>([]);
  const [area, setArea] = useState('');
  const [link, setLink] = useState<{ url: string; wa?: string; text: string } | null>(null);
  const done = o.status === 'fulfilled' || o.status === 'cancelled';
  const needsPrint = o.format !== 'ebook';
  const needsDigital = o.format !== 'print';

  async function act(action: string, body: Record<string, unknown> = {}, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(action); setErr(''); setMsg('');
    try {
      const r = await api<any>(`/api/admin/orders/${o.id}`, { method: 'POST', json: { action, ...body } });
      if (action === 'redx_areas') { setAreas(r.areas); setArea(r.areas[0] ? String(r.areas[0].id) : ''); return; }
      if (action === 'send_digital') {
        setLink({ url: r.access_url, wa: r.whatsapp_url, text: r.message });
        if (r.whatsapp_url) window.open(r.whatsapp_url, '_blank', 'noopener');
        setMsg(body.via === 'email' || body.via === 'both' ? `E-mail sent to ${o.email}.` : 'Link ready.');
      } else setMsg('Saved ✓');
      onChange();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }
  const btn = (label: string, action: string, body?: Record<string, unknown>, cls = 'btn', confirmText?: string) => (
    <button className={`${cls} text-sm`} disabled={!!busy || !edit} onClick={() => act(action, body, confirmText)}>{busy === action ? '…' : label}</button>
  );

  return (
    <div className="grid gap-4 bg-stone-50 p-4 text-sm md:grid-cols-3 dark:bg-stone-900/40">
      <section className="space-y-1">
        <h3 className="font-semibold">Customer</h3>
        <div>{o.full_name}</div>
        <div><a className="text-brand" href={`tel:${o.phone}`}>{o.phone}</a>{o.email && <> · <a className="text-brand" href={`mailto:${o.email}`}>{o.email}</a></>}</div>
        <div className="text-stone-600">{[o.address, o.district].filter(Boolean).join(', ') || 'No address'}</div>
        {o.note && <div className="rounded bg-white p-2 text-xs">“{o.note}”</div>}
        <div className="text-xs text-stone-500">{o.source === 'buy_now' ? 'Buy now' : o.source === 'import' ? 'Imported (sheet)' : 'Pre-order'} · {FORMAT[o.format]} · {o.quantity} copy</div>
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">1. Payment</h3>
        <div>Total {bdt(o.total_minor)} · Paid <b>{bdt(o.paid_minor)}</b>{due > 0 && <> · Due <b className="text-red-600">{bdt(due)}</b></>}</div>
        {o.payment_method && <div className="text-xs text-stone-500">via {o.payment_method}{o.payment_ref && ` · ref ${o.payment_ref}`}</div>}
        {!done && due > 0 && (
          <div className="space-y-2 rounded-lg border bg-white p-2">
            <div className="flex gap-2">
              <input className="w-24 rounded border px-2 py-1" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount received (taka)" />
              <select className="rounded border px-2 py-1" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="bkash">bKash</option><option value="bank">Bank</option><option value="nagad">Nagad</option><option value="cash">Cash</option><option value="other">Other</option>
              </select>
            </div>
            <input className="w-full rounded border px-2 py-1" placeholder="Transaction ID / reference" value={ref} onChange={(e) => setRef(e.target.value)} />
            {btn('✓ Money received', 'payment', { amount: Number(amount), method, ref })}
          </div>
        )}
        {!done && o.paid_minor > 0 && btn('Undo payment', 'undo_payment', {}, 'text-xs text-red-600 underline', 'Reset this order to unpaid?')}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">2. Delivery</h3>
        {needsDigital && (
          <div className="space-y-2 rounded-lg border bg-white p-2">
            <div className="font-medium">💻 Digital copy {o.digital_sent_at && <span className="badge bg-violet-100 text-violet-800">sent {o.digital_sent_via} {new Date(o.digital_sent_at).toLocaleDateString()}</span>}</div>
            {o.payment_status !== 'paid' ? <p className="text-xs text-stone-500">Record full payment first.</p> : !done && (
              <div className="flex flex-wrap gap-2">
                {o.email && btn('✉️ Send by e-mail', 'send_digital', { via: 'email' })}
                {btn('🟢 Send by WhatsApp', 'send_digital', { via: 'whatsapp' }, 'btn-outline')}
                {o.email && btn('Both', 'send_digital', { via: 'both' }, 'btn-outline')}
              </div>
            )}
            {link && (
              <div className="space-y-1 text-xs">
                <div className="break-all">Private link: <a className="text-brand" href={link.url} target="_blank" rel="noreferrer">{link.url}</a></div>
                <div className="flex gap-2">
                  <button className="underline" onClick={() => navigator.clipboard.writeText(link.text)}>Copy message</button>
                  {link.wa && <a className="underline" href={link.wa} target="_blank" rel="noreferrer">Open WhatsApp again</a>}
                </div>
              </div>
            )}
          </div>
        )}
        {needsPrint && (
          <div className="space-y-2 rounded-lg border bg-white p-2">
            <div className="font-medium">📦 Printed book <span className={`badge ${DEL[o.delivery_status]}`}>{o.delivery_status.replace('_', ' ')}</span></div>
            {o.tracking_code ? (
              <div className="space-y-1">
                <div>{o.courier?.replace('manual:', '')} · <span className="font-mono">{o.tracking_code}</span>{o.tracking_url && <> · <a className="text-brand" href={o.tracking_url} target="_blank" rel="noreferrer">Track</a></>}</div>
                {o.cod_minor > 0 && <div className="text-xs">Courier collects (COD): <b>{bdt(o.cod_minor)}</b></div>}
                {o.courier_status && <div className="text-xs text-stone-500">Courier status: {o.courier_status}</div>}
                {!done && (o.courier === 'steadfast' || o.courier === 'redx') && btn('↻ Refresh status', 'refresh_tracking', {}, 'btn-outline')}
              </div>
            ) : !done && o.delivery_status !== 'not_required' && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {(['steadfast', 'redx', 'manual'] as const).map((c) => (
                    <button key={c} type="button" onClick={() => { setCourier(c); if (c === 'redx' && couriers.redx && !areas.length) act('redx_areas'); }}
                      className={`rounded border px-2 py-1 text-xs ${courier === c ? 'border-brand bg-brand text-white' : ''}`}>
                      {c === 'steadfast' ? 'Steadfast' : c === 'redx' ? 'RedX' : 'Other courier'}{c !== 'manual' && !couriers[c] ? ' (no key)' : ''}
                    </button>
                  ))}
                </div>
                {courier !== 'manual' ? (
                  <>
                    <div className="flex gap-2">
                      <label className="text-xs">COD ৳<input className="ml-1 w-20 rounded border px-1" type="number" min={0} value={cod} onChange={(e) => setCod(e.target.value)} /></label>
                      <label className="text-xs">Weight g<input className="ml-1 w-16 rounded border px-1" type="number" min={50} value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
                    </div>
                    {courier === 'redx' && areas.length > 0 && (
                      <select className="w-full rounded border px-2 py-1 text-xs" value={area} onChange={(e) => setArea(e.target.value)}>
                        {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    )}
                    {btn(`🚚 Create ${courier === 'steadfast' ? 'Steadfast' : 'RedX'} delivery`, 'ship', {
                      courier, cod: Number(cod), weight_grams: Number(weight),
                      ...(courier === 'redx' && area ? { redx_area_id: Number(area), redx_area_name: areas.find((a) => String(a.id) === area)?.name } : {}),
                    }, 'btn', `Book ${courier} pickup for ${o.order_code}? COD ৳${cod}`)}
                  </>
                ) : (
                  <>
                    <input className="w-full rounded border px-2 py-1" placeholder="Courier name (Pathao, Sundarban…)" value={manualName} onChange={(e) => setManualName(e.target.value)} />
                    <input className="w-full rounded border px-2 py-1" placeholder="Tracking / consignment number" value={manualTrack} onChange={(e) => setManualTrack(e.target.value)} />
                    {btn('Save shipment', 'manual_ship', { courier_name: manualName, tracking: manualTrack, cod: Number(cod) })}
                  </>
                )}
                {btn('No delivery needed (picked up)', 'no_delivery', {}, 'text-xs underline')}
              </div>
            )}
          </div>
        )}

        <h3 className="pt-1 font-semibold">3. Finish</h3>
        {o.status === 'fulfilled' ? <p className="text-emerald-700">✅ Completed</p>
          : o.status === 'cancelled' ? btn('Reopen', 'reopen', {}, 'btn-outline')
          : (
            <div className="flex flex-wrap gap-2">
              {btn('✅ Delivered, complete order', 'complete', {}, 'btn', `Mark ${o.order_code} as delivered and complete?`)}
              {btn('Cancel order', 'cancel', {}, 'text-xs text-red-600 underline', `Cancel ${o.order_code}?`)}
            </div>
          )}
        {msg && <p className="text-emerald-700">{msg}</p>}
        {err && <p className="text-red-600">{err}</p>}
      </section>
    </div>
  );
}
