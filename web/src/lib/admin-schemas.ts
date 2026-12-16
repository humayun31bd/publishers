import { z } from 'zod';

export const ROLES = ['reader', 'author', 'publisher', 'editor', 'admin'] as const;

export const BookAdminInput = z.object({
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().max(200).nullish(),
  description: z.string().max(10000).nullish(),
  language: z.string().max(10).default('bn'),
  isbn: z.string().max(20).nullish(),
  cover_url: z.string().max(500).nullish(),
  price_bdt: z.coerce.number().min(0).max(100000).default(0),
  /** Printed copy price. Empty/null = same as ebook price. */
  print_price_bdt: z.preprocess((v) => (v === '' || v === undefined ? null : v), z.coerce.number().min(0).max(100000).nullable()).optional(),
  preview_pages: z.coerce.number().int().min(0).max(50).default(2),
  author_id: z.string().uuid(),
  publisher_id: z.string().uuid().nullish(),
  category_id: z.string().uuid().nullish(),
});

export const AuthorInput = z.object({
  pen_name: z.string().trim().min(1).max(120),
  full_name: z.string().max(120).nullish(),
  bio: z.string().max(2000).nullish(),
  biography_long: z.string().max(20000).nullish(),
  photo_url: z.string().max(500).nullish(),
  email: z.string().email().nullish().or(z.literal('')),
  phone: z.string().max(30).nullish(),
  website: z.string().max(300).nullish(),
  nationality: z.string().max(60).nullish(),
  location: z.string().max(120).nullish(),
  verified: z.boolean().optional(),
});

export const PublisherInput = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().max(5000).nullish(),
  logo_url: z.string().max(500).nullish(),
  email: z.string().email().nullish().or(z.literal('')),
  phone: z.string().max(30).nullish(),
  website: z.string().max(300).nullish(),
  address: z.string().max(500).nullish(),
  verified: z.boolean().optional(),
});

export const UserInput = z.object({
  email: z.string().email().transform((s) => s.toLowerCase().trim()),
  password: z.string().min(8).max(200),
  full_name: z.string().max(120).nullish(),
  phone: z.string().max(30).nullish(),
  role: z.enum(ROLES).default('reader'),
  publisher_id: z.string().uuid().nullish(),
  active: z.boolean().default(true),
});
