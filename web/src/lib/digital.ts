/**
 * Digital copies for guest buyers. Books are read online only (never downloaded), so "sending the
 * book" means: give the buyer a reader account that owns the book, and a private link that signs
 * them in and opens the reader. Staff send the link by email or WhatsApp.
 */
import { createHash, randomBytes } from 'node:crypto';
import { HttpError, hashPassword } from './auth';
import { one, tx } from './db';
import { siteUrl } from './http';
import { sendMail } from './mail';

export const LINK_DAYS = Number(process.env.DIGITAL_LINK_DAYS || 30);
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

type Order = {
  id: string; order_no: string; book_id: string | null; book_title: string; full_name: string;
  phone: string; email: string | null; format: string; payment_status: string; reader_user_id: string | null;
};

/** Normalised local phone, used for the fallback login e-mail of buyers without an e-mail. */
const phoneKey = (p: string) => {
  const d = p.replace(/\D/g, '');
  return d.startsWith('880') ? '0' + d.slice(3) : d;
};

/** Creates (or reuses) the buyer's reader account, grants the book, and issues a fresh access link. */
export async function issueDigitalAccess(orderId: string) {
  const o = await one<Order>('select id, order_no, book_id, book_title, full_name, phone, email, format, payment_status, reader_user_id from preorders where id = $1', [orderId]);
  if (!o) throw new HttpError(404, 'Order not found');
  if (!o.book_id) throw new HttpError(422, 'This order is not linked to a book on the site');
  if (o.format === 'print') throw new HttpError(422, 'This is a print-only order. Change the format to eBook or Both first.');
  if (o.payment_status !== 'paid') throw new HttpError(409, 'Mark the payment as received before sending the digital copy');

  const token = randomBytes(24).toString('base64url');
  const userId = await tx(async (c) => {
    let uid = o.reader_user_id;
    if (!uid) {
      const loginEmail = (o.email || `${phoneKey(o.phone)}@buyer.arggbd.com`).toLowerCase();
      const found = await c.query('select id, role from users where email = $1', [loginEmail]);
      if (found.rows[0] && found.rows[0].role !== 'reader') {
        // Never hand out a sign-in link for a staff or author account.
        throw new HttpError(409, 'This e-mail belongs to a staff/author account. Edit the order e-mail or send by WhatsApp with a different e-mail.');
      }
      if (found.rows[0]) uid = found.rows[0].id;
      else {
        const pw = await hashPassword(randomBytes(18).toString('base64url')); // they sign in with the link
        const r = await c.query(
          `insert into users (email, password_hash, full_name, phone, role) values ($1,$2,$3,$4,'reader') returning id`,
          [loginEmail, pw, o.full_name, o.phone],
        );
        uid = r.rows[0].id;
      }
      await c.query('update preorders set reader_user_id = $2 where id = $1', [o.id, uid]);
    }
    await c.query('insert into purchases (user_id, book_id) values ($1,$2) on conflict do nothing', [uid, o.book_id]);
    // A new link replaces older ones for this order.
    await c.query('delete from digital_access_links where order_id = $1', [o.id]);
    await c.query(
      `insert into digital_access_links (token_hash, order_id, user_id, book_id, expires_at) values ($1,$2,$3,$4, now() + ($5 || ' days')::interval)`,
      [sha256(token), o.id, uid, o.book_id, String(LINK_DAYS)],
    );
    return uid!;
  });
  return { order: o, userId, url: `${siteUrl()}/access/${token}` };
}

export function digitalMessage(o: Pick<Order, 'full_name' | 'book_title' | 'order_no'>, url: string) {
  return [
    `প্রিয় ${o.full_name},`,
    `আপনার অর্ডার PO-${o.order_no} এর পেমেন্ট পাওয়া গেছে। "${o.book_title}" বইটির ডিজিটাল কপি পড়তে নিচের লিংকে ক্লিক করুন:`,
    url,
    `লিংকটি ${LINK_DAYS} দিন সক্রিয় থাকবে এবং শুধু আপনার জন্য। অন্য কাউকে শেয়ার করবেন না।`,
    '',
    `Dear ${o.full_name}, your payment for order PO-${o.order_no} is received. Read "${o.book_title}" here: ${url}`,
    '— ARGG Publications',
  ].join('\n');
}

export async function emailDigital(o: Order, url: string) {
  if (!o.email) throw new HttpError(422, 'This buyer has no e-mail address. Send it by WhatsApp instead.');
  await sendMail(o.email, `আপনার বই: ${o.book_title}`, digitalMessage(o, url));
}

/** wa.me link that opens WhatsApp with the message ready to send to the buyer's number. */
export function whatsappLink(phone: string, text: string) {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('0')) d = '88' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
