'use client';
import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetPortal = DialogPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0',
      className,
    )}
    {...props}
  />
));
SheetOverlay.displayName = DialogPrimitive.Overlay.displayName;

// Shared transition primitive for all sides.
const sheetBase =
  'fixed z-50 gap-4 bg-white p-6 shadow-lg transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out';

const sheetVariants = cva(sheetBase, {
  variants: {
    side: {
      // Top sheet — stays top on all viewports.
      top:
        'inset-x-0 top-0 border-b rounded-b-2xl data-[state=open]:slide-in-from-top data-[state=closed]:slide-out-to-top',
      // Bottom sheet — universally bottom-anchored.
      bottom:
        'inset-x-0 bottom-0 border-t rounded-t-2xl pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
      // Side sheets — on phones (<sm) become a bottom-sheet (quick-action
      // style). On tablet+, attach to the side as before.
      start: [
        // Mobile: bottom sheet
        'inset-x-0 bottom-0 top-auto w-full max-h-[92vh] overflow-y-auto rounded-t-2xl border-t pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]',
        'data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
        // sm+: side-attached (start)
        'sm:inset-y-0 sm:bottom-auto sm:top-auto sm:start-0 sm:end-auto sm:h-full sm:w-3/4 sm:max-w-md sm:max-h-none sm:overflow-y-auto sm:rounded-t-none sm:rounded-e-2xl sm:border-t-0 sm:border-e sm:pb-6',
        'sm:data-[state=open]:slide-in-from-left sm:data-[state=closed]:slide-out-to-left',
      ].join(' '),
      end: [
        // Mobile: bottom sheet
        'inset-x-0 bottom-0 top-auto w-full max-h-[92vh] overflow-y-auto rounded-t-2xl border-t pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]',
        'data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
        // sm+: side-attached (end)
        'sm:inset-y-0 sm:bottom-auto sm:top-auto sm:end-0 sm:start-auto sm:h-full sm:w-3/4 sm:max-w-md sm:max-h-none sm:overflow-y-auto sm:rounded-t-none sm:rounded-s-2xl sm:border-t-0 sm:border-s sm:pb-6',
        'sm:data-[state=open]:slide-in-from-right sm:data-[state=closed]:slide-out-to-right',
      ].join(' '),
    },
  },
  defaultVariants: { side: 'end' },
});

export interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof sheetVariants> {}

export const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ side = 'end', className, children, ...props }, ref) => {
  const { t } = useTranslation();
  // Show the grab handle when the sheet sits at the bottom (mobile for
  // start/end, or always for bottom).
  const showHandleMobile = side === 'start' || side === 'end' || side === 'bottom';
  return (
    <SheetPortal>
      <SheetOverlay />
      <DialogPrimitive.Content ref={ref} className={cn(sheetVariants({ side }), className)} {...props}>
        {showHandleMobile ? (
          <div
            aria-hidden
            className={cn(
              'mx-auto -mt-2 mb-1 h-1.5 w-10 rounded-full bg-slate-200',
              side !== 'bottom' && 'sm:hidden',
            )}
          />
        ) : null}
        {children}
        <DialogPrimitive.Close className="absolute end-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]">
          <X className="h-4 w-4" />
          <span className="sr-only">{t('common.close')}</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </SheetPortal>
  );
});
SheetContent.displayName = DialogPrimitive.Content.displayName;

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col space-y-2 text-start', className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} {...props} />;
}

export const SheetTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold text-slate-900', className)}
    {...props}
  />
));
SheetTitle.displayName = DialogPrimitive.Title.displayName;

export const SheetDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn('text-sm text-slate-500', className)} {...props} />
));
SheetDescription.displayName = DialogPrimitive.Description.displayName;
