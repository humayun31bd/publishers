import { generateKeyPairSync, randomBytes } from 'node:crypto';
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const b64 = (s) => Buffer.from(s).toString('base64');
console.log('PUBLICATION_SIGNING_PRIVATE_KEY=' + b64(privateKey.export({ type: 'pkcs8', format: 'pem' })));
console.log('PUBLICATION_SIGNING_PUBLIC_KEY=' + b64(publicKey.export({ type: 'spki', format: 'pem' })));
console.log('READER_TOKEN_SECRET=' + randomBytes(32).toString('hex'));
