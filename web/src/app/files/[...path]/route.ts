import { readPublic } from '@/lib/storage';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

/** Serves public uploads (covers, author photos). Manuscripts are never reachable here. */
export async function GET(_r: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const data = await readPublic(path);
  if (!data) return new Response('Not found', { status: 404 });
  const ext = path[path.length - 1].split('.').pop()!.toLowerCase();
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
