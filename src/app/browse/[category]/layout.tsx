import type { ReactNode } from 'react';
import { CATEGORIES } from '@/lib/categories';

// Browse screens are client-driven; prerender the public shell, not user data.
export function generateStaticParams() {
  return Object.keys(CATEGORIES).map(category => ({ category }));
}
export default function BrowseLayout({children}:{children:ReactNode}) { return children; }
