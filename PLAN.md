# ARGG Publications - Implementation Plan

Mobile-first digital publishing platform. Web + API: Next.js 15 (`web/`). DB/Auth/Storage: Supabase (`supabase/`). Mobile: Flutter (`mobile/`).
Support: support@arggbd.com (AI first line, human escalation).

## Status legend
- [x] done in this commit
- [ ] next

## Phase 1: Foundation (DONE)
- [x] Monorepo layout, architecture doc (`ARCHITECTURE.md`)
- [x] Supabase schema + RLS: profiles, authors, books, chapters, comments, cart, orders, purchases, progress, access log, support tickets
- [x] Storage buckets: covers, author-photos (public), manuscripts (private)
- [x] Auth: email/password (web cookies, mobile Bearer JWT)

## Phase 2: Authors & publishing (DONE)
- [x] Full author profile entry (pen name, bio, biography, DOB, photo, banner, socials, genres, awards, education)
- [x] Public author profile page `/authors/[slug]`
- [x] Author Studio `/dashboard`: create book, edit metadata, cover upload
- [x] Manuscript upload (.docx/.txt/.md) -> auto chapter split (English + Bangla headings) -> auto pagination
- [x] Sign & publish: Ed25519 signature per chapter + whole book
- [x] Public verification `/verify/[bookId]`

## Phase 3: QR codes (DONE)
Recommended generator: **`qrcode` (npm, server-side)** with error-correction H, ARGG green.
Mobile uses **`qr_flutter`** (display) + **`mobile_scanner`** (scan). Optional branded styling: `qr-code-styling`.
- [x] Book QR -> `/q/b/{bookId}` -> book page
- [x] Chapter QR -> `/q/c/{chapterId}` -> chapter page with comments
- [x] SVG/PNG endpoint `/api/qr/{book|chapter}/{id}?format=png`
- [x] Printable QR sheet per book `/dashboard/books/{id}/qr`

## Phase 4: Commerce (DONE)
- [x] Cart (add/remove, owned-check)
- [x] Checkout -> SSLCommerz (bKash, Nagad, cards), server-side price recompute
- [x] IPN with signature verification + amount/currency validation, idempotent fulfilment
- [x] Library with reading progress

## Phase 5: Protected reader (DONE)
- [x] Page-by-page flip reader with 3D page-turn animation, swipe/tap/keys, TOC, slider
- [x] No download endpoint, page served one at a time after entitlement check
- [x] 5-minute HMAC reader token bound to user + book, rate limit 40 pages/min, access log
- [x] Canvas rendering (no selectable text), copy/print/save/context-menu blocked, blur on focus loss/PrintScreen
- [x] Forensic watermark (user email + id) on every page
- [x] Mobile: FLAG_SECURE / iOS capture blur via `screen_protector`
- Note: no web technology can fully stop an external camera or OS-level capture. Watermarking makes leaks traceable.

## Phase 6: Community & support (DONE)
- [x] Threaded chapter comments, rate limited
- [x] AI support chat (Claude) web widget + mobile tab, ticket storage, auto email escalation to support@arggbd.com

## Phase 7: Next steps (TODO)
- [x] Self-hosted PostgreSQL (local now, VPS at release) with own auth (scrypt + signed session cookie/Bearer). See `DEPLOY_VPS.md`
- [ ] SSLCommerz merchant credentials (live), set `SSLCZ_SANDBOX=false`
- [ ] SMTP for support@arggbd.com, `ANTHROPIC_API_KEY`
- [ ] Admin panel: approve authors/books, moderate comments, verify authors, refunds
- [ ] Author royalties & payout reports
- [ ] Redis rate-limit (multi-instance), CDN, monitoring
- [ ] Mobile: deep links (app_links) for QR URLs, store releases (Play Store / App Store)
- [ ] Bangla UI translation (next-intl), reviews/ratings, wishlist, coupons
- [ ] Image-based pages (pre-rendered, server-side watermark) for highest protection

## Run (local PostgreSQL)
```
cd web
npm install
npm run keys          # signing keys -> .env.local
# set DATABASE_URL in .env.local, e.g. postgres://postgres:PASS@localhost:5432/argg_publications
npm run db:migrate
npm run db:seed       # demo: author@arggbd.com/author123, reader@arggbd.com/reader123, admin@arggbd.com/admin123
npm run dev           # http://localhost:3010
node scripts/e2e.mjs  # end-to-end check against running server

cd mobile
flutter pub get
flutter run --dart-define=API_BASE=http://10.0.2.2:3010
```
