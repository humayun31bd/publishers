import QRCode from 'qrcode';
import { siteUrl } from './http';

export const bookQrUrl = (bookId: string) => `${siteUrl()}/q/b/${bookId}`;
export const chapterQrUrl = (chapterId: string) => `${siteUrl()}/q/c/${chapterId}`;

const opts = { errorCorrectionLevel: 'H' as const, margin: 2, color: { dark: '#0f5132', light: '#ffffff' } };

export async function qrSvg(url: string) {
  return QRCode.toString(url, { ...opts, type: 'svg', width: 512 });
}

export async function qrPng(url: string) {
  return QRCode.toBuffer(url, { ...opts, type: 'png', width: 1024 });
}

export async function qrDataUrl(url: string) {
  return QRCode.toDataURL(url, { ...opts, width: 400 });
}
