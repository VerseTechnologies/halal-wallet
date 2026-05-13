'use client';
import * as React from 'react';
import * as ToastPrimitive from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const ToastProvider = ToastPrimitive.Provider;
export const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Viewport
    ref={ref}
    className={cn(
      'fixed bottom-0 end-0 z-[100] flex max-h-screen w-full flex-col-reverse gap-2 p-4 sm:max-w-[420px]',
      className,
    )}
    {...props}
  />
));
ToastViewport.displayName = ToastPrimitive.Viewport.displayName;

export const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Root> & {
    intent?: 'default' | 'success' | 'error' | 'warning';
  }
>(({ className, intent = 'default', ...props }, ref) => (
  <ToastPrimitive.Root
    ref={ref}
    className={cn(
      'group pointer-events-auto relative flex w-full items-start justify-between gap-3 overflow-hidden rounded-xl border p-4 shadow-lg',
      intent === 'default' && 'border-slate-200 bg-white text-slate-900',
      intent === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-900',
      intent === 'error' && 'border-red-200 bg-red-50 text-red-900',
      intent === 'warning' && 'border-amber-200 bg-amber-50 text-amber-900',
      className,
    )}
    {...props}
  />
));
Toast.displayName = ToastPrimitive.Root.displayName;

export const ToastTitle = ToastPrimitive.Title;
export const ToastDescription = ToastPrimitive.Description;

export const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Close
    ref={ref}
    className={cn(
      'absolute end-2 top-2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700',
      className,
    )}
    {...props}
  >
    <X className="h-3.5 w-3.5" />
  </ToastPrimitive.Close>
));
ToastClose.displayName = ToastPrimitive.Close.displayName;

// ----- Toaster (consumable from any client component) -----

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  intent?: 'default' | 'success' | 'error' | 'warning';
}

interface ToastStore {
  toasts: ToastItem[];
  add: (t: Omit<ToastItem, 'id'>) => void;
  remove: (id: string) => void;
}

const ToastContext = React.createContext<ToastStore | null>(null);

export function useToast(): ToastStore {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <Toaster />');
  return ctx;
}

export function Toaster({ children }: { children?: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const add = React.useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((cur) => [...cur, { ...t, id }]);
    window.setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== id)), 4500);
  }, []);
  const remove = React.useCallback((id: string) => {
    setToasts((cur) => cur.filter((x) => x.id !== id));
  }, []);
  const value = React.useMemo(() => ({ toasts, add, remove }), [toasts, add, remove]);
  return (
    <ToastContext.Provider value={value}>
      <ToastProvider>
        {children}
        {toasts.map((t) => (
          <Toast key={t.id} intent={t.intent} onOpenChange={(open) => !open && remove(t.id)}>
            <div className="flex flex-col gap-0.5">
              <ToastTitle className="text-sm font-semibold">{t.title}</ToastTitle>
              {t.description ? (
                <ToastDescription className="text-sm opacity-90">
                  {t.description}
                </ToastDescription>
              ) : null}
            </div>
            <ToastClose />
          </Toast>
        ))}
        <ToastViewport />
      </ToastProvider>
    </ToastContext.Provider>
  );
}
