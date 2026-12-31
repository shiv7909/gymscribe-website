"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);
  const show = useCallback((message: string) => setToast({ message, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(7rem+var(--badge))] z-50 flex justify-center md:bottom-[calc(2rem+var(--badge))] print:hidden"
      >
        {toast && (
          <p key={toast.id} className="animate-[toast-in_450ms_var(--ease-glide)] rounded-full bg-ink px-6 py-4 text-sm font-bold text-page shadow-float">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
