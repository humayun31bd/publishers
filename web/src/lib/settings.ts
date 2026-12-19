import { one, q } from './db';

/** Feature switches admins can flip at /admin/settings. Defaults apply when the row is missing or the table is not migrated yet. */
export const FEATURES = {
  preorder_enabled: { label: 'Pre-order', help: 'Show the pre-order form and button on the website. When off, readers only see "Order book".', default: false },
} as const;
export type FeatureKey = keyof typeof FEATURES;

export async function getFlag(key: FeatureKey): Promise<boolean> {
  try {
    const r = await one<{ value: unknown }>('select value from site_settings where key = $1', [key]);
    return r ? r.value === true : FEATURES[key].default;
  } catch {
    return FEATURES[key].default;
  }
}

export async function allFlags() {
  const out: Record<string, boolean> = {};
  for (const k of Object.keys(FEATURES) as FeatureKey[]) out[k] = await getFlag(k);
  return out;
}

export async function setFlag(key: FeatureKey, on: boolean, userId: string) {
  await q(
    `insert into site_settings (key, value, updated_at, updated_by) values ($1, $2::jsonb, now(), $3)
     on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`,
    [key, JSON.stringify(on), userId],
  );
}
