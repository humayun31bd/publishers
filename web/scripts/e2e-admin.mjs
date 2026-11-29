// Admin + RBAC end-to-end. Needs dev server on :3010 and seeded staff accounts (npm run db:seed).
const B = process.env.BASE || 'http://localhost:3010';
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; };

async function login(email, password) {
  const r = await fetch(B + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const cookie = r.headers.get('set-cookie')?.split(';')[0];
  return { r, j: await r.json(), cookie };
}
function client(cookie) {
  const call = async (method, url, body, raw) => {
    const r = await fetch(B + url, { method, headers: { ...(cookie && { cookie }), ...(body && !raw && { 'content-type': 'application/json' }) }, body: raw ? body : body ? JSON.stringify(body) : undefined });
    return { s: r.status, j: await r.json().catch(() => ({})) };
  };
  return { get: (u) => call('GET', u), post: (u, b, raw) => call('POST', u, b, raw), patch: (u, b) => call('PATCH', u, b), del: (u) => call('DELETE', u) };
}

// ---- login gate
ok((await login('reader@arggbd.com', 'reader123')).r.status === 403, 'reader refused at admin login (403)');
ok((await login('author@arggbd.com', 'author123')).r.status === 403, 'author refused at admin login (403)');
ok((await login('admin@arggbd.com', 'wrong')).r.status === 401, 'wrong password 401');
const anon = client();
ok((await anon.get('/api/admin/books')).s === 401, 'anon blocked from admin API');
ok((await fetch(B + '/admin/login')).status === 200, 'admin login page renders');

const A = await login('admin@arggbd.com', 'admin123');
ok(A.r.status === 200 && A.j.permissions.users?.includes('delete'), 'admin login + full permissions');
const admin = client(A.cookie);
const E = await login('editor@arggbd.com', 'editor123');
ok(E.r.status === 200 && !E.j.permissions.users, 'editor login, no users permission');
const editor = client(E.cookie);
const P = await login('publisher@arggbd.com', 'publisher123');
ok(P.r.status === 200 && P.j.permissions.books?.includes('publish'), 'publisher login');
const pub = client(P.cookie);

// ---- RBAC matrix
ok((await editor.get('/api/admin/users')).s === 403, 'editor cannot list users');
ok((await pub.get('/api/admin/users')).s === 403, 'publisher cannot list users');
ok((await editor.get('/api/admin/books')).s === 200, 'editor lists books');
ok((await pub.post('/api/admin/publishers', { name: 'Rogue' })).s === 403, 'publisher cannot create publishers');
ok((await editor.del('/api/admin/authors/00000000-0000-0000-0000-000000000000')).s === 403, 'editor cannot delete authors');
ok((await admin.get('/api/admin/stats')).j.books?.total >= 1, 'dashboard stats');

// ---- Publisher CRUD (admin)
const pc = await admin.post('/api/admin/publishers', { name: `Test Press ${Date.now()}`, email: 'press@test.local', verified: true });
ok(pc.s === 201 && pc.j.publisher?.id, 'create publisher');
const pid = pc.j.publisher?.id;
ok((await admin.patch(`/api/admin/publishers/${pid}`, { phone: '01700000000' })).j.publisher?.phone === '01700000000', 'update publisher');
ok((await admin.get('/api/admin/publishers?q=Test%20Press')).j.publishers.some((p) => p.id === pid), 'search publishers');

// ---- Author CRUD (editor)
const ac = await editor.post('/api/admin/authors', { pen_name: `Test Author ${Date.now()}`, bio: 'bio' });
ok(ac.s === 201, 'editor creates author');
const aid = ac.j.author.id;
ok((await editor.patch(`/api/admin/authors/${aid}`, { verified: true })).j.author?.verified === true, 'editor updates author');
ok((await admin.post('/api/admin/authors', { pen_name: '' })).s === 400, 'author validation (empty name 400)');

// ---- Book publish workflow (admin)
const bc = await admin.post('/api/admin/books', { title: 'RBAC Test Book', author_id: aid, publisher_id: pid, price_bdt: 0 });
ok(bc.s === 201 && bc.j.book.status === 'draft', 'create book (draft)');
const bid = bc.j.book.id;
ok((await admin.post(`/api/admin/books/${bid}/publish`, { action: 'publish' })).s === 400, 'cannot publish without content');
const fd = new FormData();
fd.append('file', new Blob(['Chapter 1: Start\nHello world.\n\nChapter 2: End\nGoodbye world.']), 'test.txt');
const imp = await admin.post(`/api/admin/books/${bid}/publish`, fd, true);
ok(imp.s === 200 && imp.j.chapters.length === 2, `import manuscript (${imp.j.chapters?.length} chapters)`);
ok((await admin.post(`/api/admin/books/${bid}/publish`, { action: 'review' })).j.status === 'review', 'send for review');
const pb = await admin.post(`/api/admin/books/${bid}/publish`, { action: 'publish' });
ok(pb.s === 200 && pb.j.content_hash && pb.j.qr.chapters.length === 2, 'sign & publish with QR');
const detail = (await admin.get(`/api/admin/books/${bid}`)).j;
ok(detail.book.status === 'published' && detail.chapters.every((c) => c.signed), 'all chapters signed');
ok((await fetch(`${B}/api/reader/${bid}/page/1`)).status === 200, 'free published book readable anonymously');
ok((await admin.patch(`/api/admin/books/${bid}`, { price_bdt: 99, preview_pages: 0 })).j.book?.price_minor === 9900, 'update price + preview');
ok((await fetch(`${B}/api/reader/${bid}/page/1`)).status === 402, 'now paid, anon blocked');
ok((await admin.post(`/api/admin/books/${bid}/publish`, { action: 'unpublish' })).j.status === 'draft', 'unpublish');
ok((await admin.get(`/api/admin/books?q=RBAC%20Test&status=draft`)).j.books.some((b) => b.id === bid), 'search + status filter');

// ---- Publisher scope: sees only own publisher's books
const pubBooks = (await pub.get('/api/admin/books?limit=100')).j.books;
ok(pubBooks.length > 0 && !pubBooks.some((b) => b.id === bid), 'publisher sees only own books');
ok((await pub.get(`/api/admin/books/${bid}`)).s === 403, 'publisher blocked from other publisher book');
ok((await pub.patch(`/api/admin/books/${bid}`, { title: 'hacked' })).s === 403, 'publisher cannot edit other book');
const own = await pub.post('/api/admin/books', { title: 'Publisher Own Book', author_id: aid, publisher_id: pid });
ok(own.s === 201 && own.j.book.publisher_id !== pid, 'publisher create forced to own publisher');
ok((await pub.del(`/api/admin/books/${own.j.book.id}`)).j.deleted, 'publisher deletes own book');

// ---- Delete guards
ok((await admin.del(`/api/admin/authors/${aid}`)).s === 409, 'cannot delete author with books');
ok((await admin.del(`/api/admin/publishers/${pid}`)).s === 409, 'cannot delete publisher with books');

// ---- Users CRUD + guards
const email = `staff${Date.now()}@test.local`;
const uc = await admin.post('/api/admin/users', { email, password: 'longpassword1', role: 'editor', full_name: 'Temp' });
ok(uc.s === 201, 'create staff user');
ok((await admin.post('/api/admin/users', { email, password: 'longpassword1' })).s === 409, 'duplicate email 409');
ok((await admin.post('/api/admin/users', { email: 'x@y.z', password: 'short' })).s === 400, 'short password 400');
const uid = uc.j.user.id;
ok((await admin.patch(`/api/admin/users/${uid}`, { role: 'publisher', publisher_id: pid })).j.user?.role === 'publisher', 'change role');
ok((await admin.patch(`/api/admin/users/${uid}`, { active: false })).j.user?.active === false, 'disable user');
ok((await login(email, 'longpassword1')).r.status === 403, 'disabled user cannot sign in');
ok((await admin.patch(`/api/admin/users/${A.j.user.id}`, { role: 'reader' })).s === 400, 'admin cannot demote self');
ok((await admin.del(`/api/admin/users/${A.j.user.id}`)).s === 400, 'admin cannot delete self');
ok((await admin.del(`/api/admin/users/${uid}`)).j.deleted, 'delete user');

// ---- cleanup
ok((await admin.del(`/api/admin/books/${bid}`)).j.deleted, 'delete book');
ok((await admin.del(`/api/admin/authors/${aid}`)).j.deleted, 'delete author');
ok((await admin.del(`/api/admin/publishers/${pid}`)).j.deleted, 'delete publisher');

console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED');
process.exit(fail ? 1 : 0);
