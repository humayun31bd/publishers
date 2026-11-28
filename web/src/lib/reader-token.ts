import { createHmac, timingSafeEqual } from 'node:crypto';

const secret = () => process.env.READER_TOKEN_SECRET || 'dev-reader-secret';
const TTL = 5 * 60;

export function issueReaderToken(userId: string, bookId: string) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const payload = `${userId}.${bookId}.${exp}`;
  const mac = createHmac('sha256', secret()).update(payload).digest('base64url');
  return { token: Buffer.from(payload).toString('base64url') + '.' + mac, exp };
}

export function verifyReaderToken(token: string | null, userId: string, bookId: string) {
  if (!token) return false;
  const [p, mac] = token.split('.');
  if (!p || !mac) return false;
  const payload = Buffer.from(p, 'base64url').toString();
  const expected = createHmac('sha256', secret()).update(payload).digest('base64url');
  const a = Buffer.from(mac), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  const [u, bk, exp] = payload.split('.');
  return u === userId && bk === bookId && Number(exp) > Date.now() / 1000;
}
