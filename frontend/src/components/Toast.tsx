import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}
interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export const useToast = (): ToastApi => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId.current++;
      setItems((list) => [...list.slice(-3), { id, kind, message }]);
      window.setTimeout(() => dismiss(id), 3800);
    },
    [dismiss],
  );

  const api: ToastApi = {
    success: (m) => push('success', m),
    error: (m) => push('error', m),
    info: (m) => push('info', m),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="nx-toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`nx-toast nx-toast-${t.kind}`} role="status">
            {t.kind === 'success' ? (
              <svg className="nx-tick" viewBox="0 0 24 24" width="22" height="22" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.25" />
                <path d="M7 12.5l3.2 3.2L17 9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <AlertCircle className="w-[22px] h-[22px]" />
            )}
            <span className="flex-1 text-[13px] font-medium">{t.message}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="nx-toast-x">
              <X className="w-4 h-4" />
            </button>
            <i className="nx-toast-bar" />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
