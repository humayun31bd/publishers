import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { getUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { sendMail, SUPPORT_EMAIL } from '@/lib/mail';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

const SYSTEM = `You are the AI support assistant for ARGG Publications (digital books platform by ARGG, Bangladesh).
Help readers and authors with: buying books (cart, SSLCommerz: bKash/Nagad/cards), accessing purchased books in the Library,
the page-flip reader, QR codes (book QR opens the book, each chapter QR opens that chapter's comments),
author profiles, uploading manuscripts (.docx/.txt/.md), publishing and digital signatures (verify at /verify/{bookId}).
Policies: books cannot be downloaded, only read online/in-app after purchase. Screenshots/copying are not allowed.
Reply in the user's language (Bangla or English), concise and friendly.
If the issue needs a human (refunds, payment debited but book missing, account problems, copyright), say you will escalate
to ${SUPPORT_EMAIL} and end your reply with the exact token [ESCALATE].`;

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(4000) })).min(1).max(30),
  email: z.string().email().optional(),
  ticket_id: z.string().uuid().optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await getUser();
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!rateLimit(`ai:${user?.id ?? ip}`, 20, 60_000)) return NextResponse.json({ error: 'Too many messages' }, { status: 429 });
  const { messages, email, ticket_id } = Body.parse(await req.json());

  let reply: string;
  if (!process.env.ANTHROPIC_API_KEY) {
    reply = `AI support is not configured yet. Please email ${SUPPORT_EMAIL}. [ESCALATE]`;
  } else {
    const r = await generateText({ model: anthropic('claude-sonnet-4-5'), system: SYSTEM, messages, maxOutputTokens: 600 });
    reply = r.text;
  }
  const escalate = reply.includes('[ESCALATE]');
  reply = reply.replace('[ESCALATE]', '').trim();
  const transcript = [...messages, { role: 'assistant', content: reply }];
  let id = ticket_id;
  const status = escalate ? 'escalated' : 'open';
  if (id) await one('update support_tickets set transcript = $2, status = $3 where id = $1', [id, JSON.stringify(transcript), status]);
  else {
    const data = await one('insert into support_tickets (user_id, email, subject, transcript, status) values ($1,$2,$3,$4,$5) returning id', [user?.id ?? null, email ?? user?.email ?? null, messages[0].content.slice(0, 120), JSON.stringify(transcript), status]);
    id = data?.id;
  }
  if (escalate) {
    const from = email ?? user?.email ?? 'anonymous';
    await sendMail(SUPPORT_EMAIL, `[Publications support] ticket ${id}`, transcript.map((m) => `${m.role}: ${m.content}`).join('\n\n'), from.includes('@') ? from : undefined);
  }
  return NextResponse.json({ reply, escalated: escalate, ticket_id: id });
});
