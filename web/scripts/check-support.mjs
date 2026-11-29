// Verify project-scoped support answers + bilingual config on the live support center.
const S = process.env.SUPPORT || 'https://support.arggbd.com';
const P = process.env.BASE || 'https://publisher.arggbd.com';
const chat = async (base, project, message, lang = 'auto') => {
  const r = await fetch(base + '/api/v1/chat', { method: 'POST', headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ assistant_id: project, session_id: `t_${project}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, message, response_language: lang }) });
  const j = await r.json().catch(() => ({}));
  return { s: r.status, reply: String(j.reply || j.detail || ''), src: (j.sources || []).map((x) => x.id).join(',') };
};
let fail = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${extra ? '  | ' + extra : ''}`); if (!c) fail++; };

const a = await chat(P, 'publisher', 'How do I publish my book?');
ok(a.s === 200 && /manuscript/i.test(a.reply), 'publisher: publish question answered (EN)', a.reply.slice(0, 90));
const b = await chat(P, 'publisher', 'বই কি ফ্রি?', 'bn-BD');
ok(b.s === 200 && /[\u0980-\u09FF]/.test(b.reply) && /ফ্রি/.test(b.reply), 'publisher: Bangla answer', b.reply.slice(0, 90));
const c = await chat(P, 'publisher', 'What is ARGG and which services does arggbd.com offer?');
ok(c.s === 200 && /marketplace/i.test(c.reply), 'publisher: common arggbd.com info visible', c.reply.slice(0, 90));
const d = await chat(S, 'default', 'How do I publish my book or submit a manuscript?');
ok(d.s === 200 && !/kb_publisher/.test(d.src), 'default project does NOT get publication articles', d.src || d.reply.slice(0, 60));
const e = await chat(P, 'publisher', 'What is the price of the Logitech MX Master 3S?');
ok(e.s === 200 && !/14,500/.test(e.reply), 'publisher does NOT get other project (shop) articles', e.reply.slice(0, 70));
const cfg = await (await fetch(P + '/api/v1/widget/config?assistant_id=publisher')).json();
ok(cfg.brand_title_bn && cfg.welcome_message_bn && cfg.suggested_prompts_bn?.length === 4, 'widget config bilingual for publisher');
const voice = await fetch(S + '/voice?project=publisher&lang=bn');
ok(voice.status === 200, 'voice call page reachable');
const meet = await fetch(S + '/meet');
ok(meet.status === 200, 'video meet page reachable');
const w = await (await fetch(P + '/support-widget.js')).text();
ok(w.includes('openVoice') && w.includes('data-support-url'), 'publisher serves updated widget');
console.log(fail ? `${fail} FAILED` : 'ALL PASSED');
process.exit(fail ? 1 : 0);
