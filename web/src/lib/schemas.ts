import { z } from 'zod';

export const BookInput = z.object({
  title: z.string().min(1).max(200),
  subtitle: z.string().max(200).optional(),
  description: z.string().max(5000).optional(),
  language: z.string().max(10).default('bn'),
  isbn: z.string().max(20).optional(),
  cover_url: z.string().url().optional().or(z.literal('')),
  price_bdt: z.number().min(0).max(100000),
  preview_pages: z.number().int().min(0).max(30).default(2),
  category_id: z.string().uuid().optional(),
});
