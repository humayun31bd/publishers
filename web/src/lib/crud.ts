import { HttpError, isUuid } from './auth';
import { one } from './db';

export type IdCtx = { params: Promise<{ id: string }> };

export async function idFrom(ctx: IdCtx) {
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new HttpError(400, 'Bad id');
  return id;
}

/** Builds and runs `update <table> set ... where id = $1` from allowed keys present in `data`. */
export async function updateRow(table: string, id: string, data: Record<string, unknown>, allowed: string[], touch = true) {
  const sets: string[] = [];
  const args: unknown[] = [id];
  for (const k of allowed) {
    if (data[k] === undefined) continue;
    args.push(data[k] === '' ? null : data[k]);
    sets.push(`${k} = $${args.length}`);
  }
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  if (touch) sets.push('updated_at = now()');
  const row = await one(`update ${table} set ${sets.join(', ')} where id = $1 returning *`, args);
  if (!row) throw new HttpError(404, 'Not found');
  return row;
}
