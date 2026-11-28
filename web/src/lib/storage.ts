import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

/** Local disk storage. On VPS set STORAGE_DIR to a persistent path, e.g. /var/lib/argg-publications. */
export const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || path.join(process.cwd(), 'storage'));
const PUBLIC = path.join(STORAGE_DIR, 'public');
const PRIVATE = path.join(STORAGE_DIR, 'private');

const safe = (s: string) => s.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

/** Saves a public file (covers, photos) and returns its URL served by /files/... */
export async function savePublic(folder: string, ext: string, data: Buffer) {
  const dir = path.join(PUBLIC, safe(folder));
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${randomBytes(6).toString('hex')}.${safe(ext)}`;
  await writeFile(path.join(dir, name), data);
  return `/files/${safe(folder)}/${name}`;
}

/** Saves a private file (original manuscripts). Never served publicly. */
export async function savePrivate(folder: string, filename: string, data: Buffer) {
  const dir = path.join(PRIVATE, safe(folder));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${Date.now()}-${safe(filename)}`), data);
}

export async function readPublic(parts: string[]) {
  const p = path.resolve(PUBLIC, ...parts.map(safe));
  if (!p.startsWith(PUBLIC + path.sep)) return null;
  try {
    return await readFile(p);
  } catch {
    return null;
  }
}
