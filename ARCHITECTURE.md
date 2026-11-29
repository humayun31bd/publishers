# ARGG Publications - Architecture

Mobile-first digital publishing platform for ARGG.

```
publication/
  web/        Next.js 15 (App Router) - frontend + backend API (route handlers)
  db/         PostgreSQL migrations (plain SQL, applied by web/scripts/migrate.mjs)
  deploy/     Nginx config for VPS
  mobile/     Flutter app (Android/iOS/Web) consuming the same /api
```

## Core domain
| Entity | Notes |
|---|---|
| authors | Full profile: bio, photo, contacts, socials, awards, verified flag. Public profile page `/authors/[slug]` |
| books | Owned by author, price (minor units BDT), cover, status draft/published, Ed25519 signature, QR |
| chapters | Ordered, content split into pages, per-chapter SHA-256 hash + signature + QR |
| comments | Per chapter, reached via chapter QR. Threaded (parent_id) |
| cart_items / orders / order_items / purchases | Cart -> SSLCommerz checkout -> IPN validation -> purchase entitlement |
| support_tickets | AI support (support@arggbd.com escalation) |

## QR strategy (recommended generator: `qrcode` npm, server-side)
* Book QR -> `https://publications.arggbd.com/q/b/{bookId}` -> book landing (preview + buy, or full reader if purchased).
* Chapter QR -> `https://publications.arggbd.com/q/c/{chapterId}` -> chapter page with comments; reading requires purchase.
* QR is generated on publish as SVG/PNG via `/api/qr/book/{id}` and `/api/qr/chapter/{id}` with error correction "H" so the ARGG logo can be overlaid. Printable QR sheet per book: `/dashboard/books/{id}/qr`.
* Flutter scans with `mobile_scanner` and deep-links to the same routes.
* Alternatives: `qr-code-styling` (branded, client side), Flutter `qr_flutter` for in-app display.

## Content protection (defence in depth - no system is 100% screenshot-proof)
1. **No file download ever.** Book content is stored as page text in PostgreSQL and is only ever read server-side by the API (the DB is never exposed to clients). There is no PDF/EPUB endpoint. Original manuscripts are kept in a private storage folder that is not web-served.
2. **Entitlement check per page.** `/api/reader/{bookId}/page/{n}` verifies session + purchase (or author/admin) on every request. Free preview pages are configurable.
3. **Short-lived signed reader token** (HMAC, 5 min, bound to user + book) required on page requests. Rate limited to stop scraping.
4. **Canvas rendering** - page text is drawn onto `<canvas>`, not DOM text, so it can't be selected/copied; context menu, copy, print (`@media print` hides), drag, Ctrl+S/P/C, PrintScreen are blocked. Window blur blanks the page.
5. **Forensic watermark** - user email + order id + timestamp tiled across each page so leaked captures are traceable.
6. **Mobile**: Flutter uses `FLAG_SECURE` (Android, blocks screenshots/recording) and iOS screen-capture detection which blurs content.
7. **Digital signature** - at publish, each chapter's content SHA-256 is signed with the platform Ed25519 private key (`PUBLICATION_SIGNING_PRIVATE_KEY`). Book signature = sign(concat of chapter hashes). `/api/verify/{bookId}` lets anyone verify integrity/authenticity. Readers display "Digitally signed by ARGG Publications".

## Payments
SSLCommerz (Bangladesh: bKash, Nagad, cards). Flow: cart -> `POST /api/checkout` creates pending order + gateway session -> user pays -> `POST /api/payments/sslcommerz/ipn` validates server-side (amount + currency match) -> marks order paid -> inserts `purchases`. Idempotent on `tran_id`. Sandbox by default (`SSLCZ_SANDBOX=true`).

## AI support
`POST /api/support/chat` uses Claude via AI SDK with a publications-specific system prompt; if unresolved or user asks, creates a ticket and emails support@arggbd.com.

## Roles
reader (default), author (can upload/publish own books), admin.

## Running
```
cd web && cp .env.example .env.local && npm i && npm run dev   # http://localhost:3010
cd web && npm run db:migrate && npm run db:seed
cd mobile && flutter run --dart-define=API_BASE=http://10.0.2.2:3010
```

## Auth
Own accounts in the `users` table. Passwords hashed with scrypt. Session = HMAC-signed token (30 days) sent as an HttpOnly cookie on web and as `Authorization: Bearer` from the Flutter app.

## Admin panel and RBAC
`/admin/login` is a separate staff-only sign-in (rate limited, refuses readers/authors, disabled accounts). `/admin` has a sidebar built from the user's permissions.

| Role | Books | Authors | Publishers | Users |
|---|---|---|---|---|
| admin | full + publish | full | full + verify | full |
| editor | full + publish | create/edit | create/edit | none |
| publisher | own publisher only (CRUD + publish) | view/create | own profile | none |
| author / reader | no admin access | | | |

The permission matrix lives in `web/src/lib/rbac.ts` and is enforced on every `/api/admin/*` route (the UI only hides what the API would refuse). Every write goes to `audit_log`. Guards: books with sales are archived not deleted, authors/publishers with books cannot be deleted, admins cannot demote/disable/delete themselves.

Book publish page (`/admin/books/new`, `/admin/books/{id}`): 1 Details (author, publisher, price/free, preview pages) -> 2 Content (upload PDF/DOCX/TXT/MD or write chapters) -> 3 Review checklist, then Sign & publish (Ed25519 per chapter + book, QR codes).

Demo staff: `admin@arggbd.com/admin123`, `editor@arggbd.com/editor123`, `publisher@arggbd.com/publisher123`.

## Theme
Light / dark / system toggle (header, admin sidebar, admin login). Saved in localStorage and applied before first paint.

## Hosting
Local: PostgreSQL on the dev PC. Release: PostgreSQL on the VPS, see `DEPLOY_VPS.md`.

