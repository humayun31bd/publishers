import { cache } from 'react';
import { one, q } from './db';
import { mergeContent, type SiteContent } from './site-schema';

/** Loads website content (cached per request). Falls back to defaults if the DB row/table is missing. */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  try {
    const r = await one<{ value: unknown }>(`select value from site_settings where key = 'site_content'`);
    return mergeContent(r?.value);
  } catch {
    return mergeContent(null);
  }
});

export async function saveSiteContent(value: unknown, userId: string) {
  const merged = mergeContent(value);
  await q(
    `insert into site_settings (key, value, updated_at, updated_by) values ('site_content', $1::jsonb, now(), $2)
     on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`,
    [JSON.stringify(merged), userId],
  );
  return merged;
}
