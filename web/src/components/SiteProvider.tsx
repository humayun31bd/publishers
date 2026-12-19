'use client';
import { createContext, useContext } from 'react';
import { DEFAULT_CONTENT, type SiteContent } from '@/lib/site-schema';

const Ctx = createContext<SiteContent>(DEFAULT_CONTENT);
export const SiteProvider = ({ value, children }: { value: SiteContent; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
/** Admin-edited website content for client components. Falls back to defaults outside the public site. */
export const useSite = () => useContext(Ctx);
