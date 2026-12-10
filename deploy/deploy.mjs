// Deploy helper: provisions VPS, writes .env, uploads build, migrates + seeds, starts pm2.
// Usage: node deploy/deploy.mjs <step>   steps: provision | env | upload | remote | all
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOST = 'root@83.136.219.88';
const KEY = path.join(os.homedir(), '.ssh', 'vps_83_ed25519');
const U = 'pubarggbd', DOMAIN = 'publisher.arggbd.com', PORT = 3020;
const APP = `/home/${U}/htdocs/${DOMAIN}`;
const ROOT = path.resolve(import.meta.dirname, '..');
const WEB = path.join(ROOT, 'web');
const SEC = path.join(ROOT, 'deploy', '.secrets.json'); // gitignored

const ssh = (cmd, input) => execFileSync('ssh', ['-i', KEY, '-o', 'BatchMode=yes', HOST, cmd], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'], input });
const scp = (src, dst) => execFileSync('scp', ['-i', KEY, '-o', 'BatchMode=yes', src, `${HOST}:${dst}`], { stdio: ['ignore', 'inherit', 'inherit'] });

function secrets() {
  if (existsSync(SEC)) return JSON.parse(readFileSync(SEC, 'utf8'));
  const [sitePass, dbPass, authSecret, readerSecret] = readFileSync(path.join(os.tmpdir(), 'pubsecrets.txt'), 'utf8').trim().split(/\r?\n/);
  const s = { sitePass, dbPass, authSecret, readerSecret };
  writeFileSync(SEC, JSON.stringify(s, null, 2));
  return s;
}

function localEnv() {
  const o = {};
  for (const l of readFileSync(path.join(WEB, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) o[m[1]] = m[2];
  }
  return o;
}

const steps = {
  provision() {
    const s = secrets();
    scp(path.join(ROOT, 'deploy', 'provision.sh'), '/root/pub-provision.sh');
    ssh(`bash /root/pub-provision.sh '${s.sitePass}' '${s.dbPass}'`);
  },
  env() {
    const s = secrets(), l = localEnv();
    const env = {
      NODE_ENV: 'production',
      NEXT_PUBLIC_SITE_URL: `https://${DOMAIN}`,
      DATABASE_URL: `postgres://argg_pub:${s.dbPass}@127.0.0.1:5432/argg_publications`,
      AUTH_SECRET: s.authSecret,
      READER_TOKEN_SECRET: s.readerSecret,
      STORAGE_DIR: `/home/${U}/storage`,
      PUBLICATION_SIGNING_PRIVATE_KEY: l.PUBLICATION_SIGNING_PRIVATE_KEY,
      PUBLICATION_SIGNING_PUBLIC_KEY: l.PUBLICATION_SIGNING_PUBLIC_KEY,
      SSLCZ_STORE_ID: l.SSLCZ_STORE_ID || '',
      SSLCZ_STORE_PASSWORD: l.SSLCZ_STORE_PASSWORD || '',
      SSLCZ_SANDBOX: l.SSLCZ_SANDBOX || 'true',
      ANTHROPIC_API_KEY: l.ANTHROPIC_API_KEY || '',
      SUPPORT_EMAIL: l.SUPPORT_EMAIL || 'support@arggbd.com',
      SMTP_HOST: l.SMTP_HOST || '', SMTP_PORT: l.SMTP_PORT || '587', SMTP_USER: l.SMTP_USER || '', SMTP_PASS: l.SMTP_PASS || '',
      GOOGLE_SA_EMAIL: l.GOOGLE_SA_EMAIL || '', GOOGLE_SA_PRIVATE_KEY: l.GOOGLE_SA_PRIVATE_KEY || '',
      COOKIE_SECURE: 'true',
      PORT: String(PORT),
    };
    const text = Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n') + '\n';
    ssh(`cat > ${APP}/.env.production && chown ${U}:${U} ${APP}/.env.production && chmod 600 ${APP}/.env.production`, text);
  },
  upload() {
    const tgz = path.join(os.tmpdir(), 'pubweb.tgz');
    execFileSync('tar', ['-czf', tgz, '--exclude=node_modules', '--exclude=.next', '--exclude=.env.local', '--exclude=storage', '--exclude=test-results', '-C', ROOT, 'web', 'db'], { stdio: 'inherit' });
    scp(tgz, '/root/pubweb.tgz');
  },
  remote() {
    ssh(`set -e
cd ${APP}
tar -xzf /root/pubweb.tgz -C /tmp && rm -rf /tmp/pubdeploy && mkdir /tmp/pubdeploy && mv /tmp/web /tmp/db /tmp/pubdeploy/
rsync -a --delete --exclude .env.production --exclude node_modules --exclude .next /tmp/pubdeploy/web/ ${APP}/
rsync -a --delete /tmp/pubdeploy/db/ /home/${U}/db/
chown -R ${U}:${U} ${APP} /home/${U}/db
sudo -u ${U} -H bash -lc 'cd ${APP} && npm ci --no-audit --no-fund && set -a && . ./.env.production && set +a && node scripts/migrate.mjs /home/${U}/db/migrations && node scripts/seed.mjs && npm run build'
sudo -u ${U} -H bash -lc 'cd ${APP} && set -a && . ./.env.production && set +a && (pm2 describe argg-publisher >/dev/null 2>&1 && pm2 restart argg-publisher --update-env || pm2 start npm --name argg-publisher -- run start:prod) && pm2 save'
echo REMOTE_DONE`);
  },
};
const step = process.argv[2] || 'all';
for (const k of step === 'all' ? ['provision', 'env', 'upload', 'remote'] : [step]) { console.log(`== ${k}`); steps[k](); }
