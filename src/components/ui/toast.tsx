"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  notify: (options: Omit<ToastItem, "id"> & { durationMs?: number }) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | undefined>(
  undefined
);

const TOAST_STYLES: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode }
> = {
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />,
  },
  error: {
    container: "border-red-200 bg-red-50 text-red-900",
    icon: <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />,
  },
  warning: {
    container: "border-amber-200 bg-amber-50 text-amber-900",
    icon: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />,
  },
  info: {
    container: "border-blue-200 bg-blue-50 text-blue-900",
    icon: <Info className="h-5 w-5 shrink-0 text-[#1b7dae]" />,
  },
};

/**
 * Provides toast notification context and renders the floating toast stack.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );

  const dismiss = React.useCallback((id: string) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const notify = React.useCallback(
    ({
      title,
      description,
      variant,
      durationMs = 3500,
    }: Omit<ToastItem, "id"> & { durationMs?: number }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      timersRef.current[id] = setTimeout(() => {
        dismiss(id);
      }, durationMs);
    },
    [dismiss]
  );

  const value = React.useMemo<ToastContextValue>(
    () => ({
      notify,
      success: (title, description) =>
        notify({ title, description, variant: "success" }),
      error: (title, description) =>
        notify({ title, description, variant: "error" }),
      info: (title, description) =>
        notify({ title, description, variant: "info" }),
      warning: (title, description) =>
        notify({ title, description, variant: "warning" }),
    }),
    [notify]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 sm:top-4 sm:bottom-auto"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.variant];
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all",
                style.container
              )}
            >
              {style.icon}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-1 text-xs opacity-85 leading-snug">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Đóng thông báo"
                className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Hook for triggering toast notifications from any client component inside ToastProvider.
 */
export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
