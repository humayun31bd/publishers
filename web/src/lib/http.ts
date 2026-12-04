import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { HttpError } from './auth';

export function handle<T extends unknown[]>(fn: (...args: T) => Promise<Response>) {
  return async (...args: T) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: 'Invalid input', issues: e.issues }, { status: 400 });
      const pgCode = (e as { code?: string })?.code;
      if (pgCode === '23505') return NextResponse.json({ error: 'Already exists (duplicate value)' }, { status: 409 });
      if (pgCode === '23503') return NextResponse.json({ error: 'In use by other records, cannot delete' }, { status: 409 });
      if (pgCode === '22P02') return NextResponse.json({ error: 'Bad id' }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
  };
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3010').replace(/\/$/, '');

export const formatBDT = (minor: number) => `৳${(minor / 100).toLocaleString('en-BD', { minimumFractionDigits: 0 })}`;

export const slugify = (s: string) => {
  // ASCII-only slugs: non-Latin titles (e.g. Bangla) break URLs/redirect headers, so fall back to "book".
  const base = s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'book';
  return base + '-' + Math.random().toString(36).slice(2, 6);
};

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

