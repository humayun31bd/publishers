# Deploy ARGG Publications to a VPS (Ubuntu 22.04/24.04 + PostgreSQL)

Stack on the server: **Nginx (TLS) -> Node 20+ (Next.js via PM2) -> PostgreSQL 16** on the same box.
Files (covers, photos, manuscripts) live on disk in `STORAGE_DIR`.

## 1. Server packages
```bash
sudo apt update && sudo apt install -y nginx postgresql postgresql-contrib git curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm i -g pm2
```

## 2. PostgreSQL database + user
```bash
sudo -u postgres psql <<'SQL'
create user argg_pub with password 'CHANGE_ME_STRONG';
create database argg_publications owner argg_pub;
\c argg_publications
create extension if not exists pgcrypto;
SQL
```
PostgreSQL listens on localhost only by default. Keep it that way (no public 5432).

## 3. App code
```bash
sudo mkdir -p /var/www/argg-publications /var/lib/argg-publications
sudo chown -R $USER /var/www/argg-publications /var/lib/argg-publications
git clone <your-repo> /var/www/argg-publications
cd /var/www/argg-publications/web
npm ci
npm run keys            # copy the 3 lines into .env.production.local
```

`web/.env.production.local`:
```
NEXT_PUBLIC_SITE_URL=https://publications.arggbd.com
DATABASE_URL=postgres://argg_pub:CHANGE_ME_STRONG@127.0.0.1:5432/argg_publications
AUTH_SECRET=<openssl rand -hex 32>
STORAGE_DIR=/var/lib/argg-publications
PUBLICATION_SIGNING_PRIVATE_KEY=...
PUBLICATION_SIGNING_PUBLIC_KEY=...
READER_TOKEN_SECRET=...
SSLCZ_STORE_ID=...
SSLCZ_STORE_PASSWORD=...
SSLCZ_SANDBOX=false
ANTHROPIC_API_KEY=...
SUPPORT_EMAIL=support@arggbd.com
SMTP_HOST=... SMTP_PORT=587 SMTP_USER=... SMTP_PASS=...
```
> Back up the signing keys. If you lose them, existing book signatures can no longer be verified.

```bash
DATABASE_URL=postgres://argg_pub:CHANGE_ME_STRONG@127.0.0.1:5432/argg_publications npm run db:migrate
npm run build
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
```

## 4. Nginx + HTTPS
```bash
sudo cp ../deploy/nginx.conf /etc/nginx/sites-available/argg-publications
sudo ln -s /etc/nginx/sites-available/argg-publications /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d publications.arggbd.com
```

## 5. SSLCommerz
In the merchant panel set the IPN URL to `https://publications.arggbd.com/api/payments/sslcommerz/ipn`.

## 6. Updates
```bash
cd /var/www/argg-publications && git pull && cd web && npm ci && npm run db:migrate && npm run build && pm2 reload argg-publications
```

## 7. Backups (cron, daily)
```bash
0 2 * * * pg_dump -U argg_pub -h 127.0.0.1 argg_publications | gzip > /var/backups/argg_pub_$(date +\%F).sql.gz
0 3 * * * tar czf /var/backups/argg_files_$(date +\%F).tgz /var/lib/argg-publications
```
(Put the DB password in `~/.pgpass` for the cron user.)

## Moving local data to the VPS
```bash
# on your PC
pg_dump -U postgres -h localhost -Fc argg_publications > argg.dump
# on the VPS
pg_restore -U argg_pub -h 127.0.0.1 -d argg_publications --no-owner argg.dump
```
Also copy `web/storage/` to `/var/lib/argg-publications/` and reuse the **same signing keys**.
