'use client';

import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toast';
import type { Locale } from '@zubbi/types';
import { AuthProvider } from './auth-provider';
import { LocaleProvider } from './locale-provider';

export function Providers({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  return (
    <LocaleProvider initialLocale={initialLocale}>
      <AuthProvider>
        <TooltipProvider delayDuration={150}>
          <Toaster>{children}</Toaster>
        </TooltipProvider>
      </AuthProvider>
    </LocaleProvider>
  );
}
