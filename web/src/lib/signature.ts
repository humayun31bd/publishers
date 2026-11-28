import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, KeyObject } from 'node:crypto';

let cached: { priv: KeyObject; pub: KeyObject } | null = null;

function keys() {
  if (cached) return cached;
  const privB64 = process.env.PUBLICATION_SIGNING_PRIVATE_KEY;
  const pubB64 = process.env.PUBLICATION_SIGNING_PUBLIC_KEY;
  if (privB64 && pubB64) {
    cached = {
      priv: createPrivateKey(Buffer.from(privB64, 'base64').toString()),
      pub: createPublicKey(Buffer.from(pubB64, 'base64').toString()),
    };
  } else {
    if (process.env.NODE_ENV === 'production') throw new Error('Signing keys not configured');
    console.warn('[signature] Using ephemeral dev Ed25519 key. Run `npm run keys`.');
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    cached = { priv: privateKey, pub: publicKey };
  }
  return cached;
}

export const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

export function hashChapter(title: string, pages: string[]) {
  return sha256(JSON.stringify({ title, pages }));
}

export function hashBook(bookId: string, chapterHashes: string[]) {
  return sha256(`${bookId}:${chapterHashes.join(':')}`);
}

export function signHash(hash: string) {
  return sign(null, Buffer.from(hash, 'hex'), keys().priv).toString('base64');
}

export function verifyHash(hash: string, signature: string) {
  try {
    return verify(null, Buffer.from(hash, 'hex'), keys().pub, Buffer.from(signature, 'base64'));
  } catch {
    return false;
  }
}

export function publicKeyPem() {
  return keys().pub.export({ type: 'spki', format: 'pem' }).toString();
}
