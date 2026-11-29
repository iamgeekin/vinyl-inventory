import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

interface Action {
  label: string;
  run: () => void;
}

type Show = (message: string, action?: Action) => void;

const ToastContext = createContext<Show | null>(null);

/** Says briefly what just happened, with an optional button such as Undo. */
export function useToast(): Show {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside ToastProvider');
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; action?: Action } | null>(null);
  const show = useCallback<Show>((message, action) => setToast((last) => ({ id: (last?.id ?? 0) + 1, message, action })), []);

  useEffect(() => {
    if (!toast) return;
    // Longer when there is something to press.
    const timer = setTimeout(() => setToast(null), toast.action ? 6000 : 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Always there, so that screen readers hear what appears in it. */}
      <div className="toast-zone" role="status">
        {toast && (
          <div key={toast.id} className="toast glass">
            <span>{toast.message}</span>
            {toast.action && (
              <button type="button" className="link" onClick={() => { setToast(null); toast.action!.run(); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
