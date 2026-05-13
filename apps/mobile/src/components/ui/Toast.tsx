import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/lib/utils';

export type ToastKind = 'info' | 'success' | 'error' | 'warning';

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  show: (kind: ToastKind, message: string) => void;
}

const Ctx = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const insets = useSafeAreaInsets();

  const show = useCallback((kind: ToastKind, message: string) => {
    const id = ++counter.current;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => {
      setToasts((t) => t.filter((toast) => toast.id !== id));
    }, 3400);
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <View
        pointerEvents="box-none"
        style={{ paddingTop: insets.top + 8 }}
        className="absolute top-0 left-0 right-0 items-center px-4"
      >
        {toasts.map((t) => (
          <ToastView key={t.id} toast={t} />
        ))}
      </View>
    </Ctx.Provider>
  );
}

function ToastView({ toast }: { toast: Toast }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    }, 3000);
    return () => clearTimeout(timer);
  }, [opacity]);
  const colors: Record<ToastKind, string> = {
    info: 'bg-slate-800',
    success: 'bg-emerald-600',
    error: 'bg-red-600',
    warning: 'bg-amber-500',
  };
  return (
    <Animated.View style={{ opacity }} className="w-full mb-2 items-center">
      <View
        className={cn(
          'rounded-2xl px-4 py-3 max-w-md shadow-lg',
          colors[toast.kind],
        )}
      >
        <Text className="text-white text-sm font-medium">{toast.message}</Text>
      </View>
    </Animated.View>
  );
}

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
