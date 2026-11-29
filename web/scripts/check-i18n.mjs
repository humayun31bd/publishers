// Live check: bn/en site toggle renders translated nav + support footer.
const B = process.env.BASE || 'https://publisher.arggbd.com';
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; };
const bn = await (await fetch(B + '/', { headers: { cookie: 'lang=bn' } })).text();
const en = await (await fetch(B + '/', { headers: { cookie: 'lang=en' } })).text();
ok(bn.includes('লাইব্রেরি') && bn.includes('এআই সহকারী ২৪/৭'), 'Bangla nav + support footer');
ok(en.includes('>Library<') && en.includes('AI assistant 24/7'), 'English nav + support footer');
ok(bn.includes('voice?project=publisher&amp;lang=bn') && en.includes('voice?project=publisher&amp;lang=en'), 'voice call link carries project + lang');
ok(bn.includes('>English<') && en.includes('>বাংলা<'), 'language toggle shown');
console.log(fail ? `${fail} FAILED` : 'ALL PASSED');
