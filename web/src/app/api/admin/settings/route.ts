import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handle } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';
import { allFlags, FEATURES, setFlag, type FeatureKey } from '@/lib/settings';

export const GET = handle(async () => {
  await authorize('settings', 'read');
  return NextResponse.json({ flags: await allFlags(), features: FEATURES });
});

const Body = z.object({ key: z.enum(Object.keys(FEATURES) as [FeatureKey, ...FeatureKey[]]), on: z.boolean() });

export const POST = handle(async (req: Request) => {
  const { user } = await authorize('settings', 'update');
  const b = Body.parse(await req.json());
  await setFlag(b.key, b.on, user.id);
  await audit(user.id, 'setting', 'site_settings', null, b);
  return NextResponse.json({ flags: await allFlags() });
});
