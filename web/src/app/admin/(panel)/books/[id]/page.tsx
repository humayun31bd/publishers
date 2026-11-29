'use client';
import { use } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import BookEditor from '../_editor';

function Inner({ id }: { id: string }) {
  const step = Number(useSearchParams().get('step')) || 1;
  return <BookEditor bookId={id} initialStep={step} />;
}

export default function EditBook({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense fallback={<p>Loading…</p>}><Inner id={id} /></Suspense>;
}
