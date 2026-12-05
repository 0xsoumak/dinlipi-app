import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ToastInput {
  message: string;
  action?: { label: string; onAction: () => void };
}

const ToastContext = createContext<((t: ToastInput) => void) | null>(null);
const DURATION_MS = 5000;

/** One quiet message at a time, bottom centre; a new one replaces the last. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(null);
  const seq = useRef(0);

  const show = useCallback((t: ToastInput) => setToast({ ...t, id: ++seq.current }), []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), DURATION_MS);
    return () => clearTimeout(id);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {/* Always mounted so screen readers hear new messages. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        {toast && (
          <div key={toast.id} className="toast pointer-events-auto">
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action!.onAction();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const ctx = use(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
