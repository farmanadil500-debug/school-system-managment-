import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, Info, X, AlertTriangle, AlertOctagon } from "lucide-react";
import { formatErrorMessage } from "../lib/error-utils";

const ToastCtx = createContext(null);

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

const STYLES = {
  success: {
    icon: CheckCircle2,
    ring: "ring-emerald-200 dark:ring-emerald-800/80",
    bar: "bg-emerald-500",
    iconColor: "text-emerald-500",
    titleDefault: "Success",
  },
  info: {
    icon: Info,
    ring: "ring-brand-200 dark:ring-brand-800/80",
    bar: "bg-brand-500",
    iconColor: "text-brand-500",
    titleDefault: "Notice",
  },
  warning: {
    icon: AlertTriangle,
    ring: "ring-amber-300 dark:ring-amber-700/80",
    bar: "bg-amber-500",
    iconColor: "text-amber-500",
    titleDefault: "Warning",
  },
  error: {
    icon: AlertOctagon,
    ring: "ring-rose-200 dark:ring-rose-800/80",
    bar: "bg-rose-500",
    iconColor: "text-rose-500",
    titleDefault: "Action Failed",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  /**
   * Supports both push(message, type) and push({ message, type, title }).
   */
  const push = useCallback(
    (messageOrOptions, typeArg = "success") => {
      const isObj =
        messageOrOptions &&
        typeof messageOrOptions === "object" &&
        !React.isValidElement(messageOrOptions);
      const rawType = isObj ? messageOrOptions.type || "info" : typeArg;
      const type = STYLES[rawType] ? rawType : "info";
      const rawMsg = isObj ? messageOrOptions.message : messageOrOptions;
      const title = isObj ? messageOrOptions.title : undefined;

      const message =
        type === "error"
          ? formatErrorMessage(rawMsg, "Unable to complete action. Please try again.")
          : String(rawMsg ?? "");

      const duration = type === "error" || type === "warning" ? 4800 : 3400;
      const id = Date.now() + Math.random();

      setToasts((prev) => [...prev.slice(-4), { id, message, type, title }]);
      setTimeout(() => remove(id), duration);
    },
    [remove]
  );

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-full max-w-sm flex-col gap-3 px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const s = STYLES[t.type] || STYLES.info;
          const Icon = s.icon;
          return (
            <div
              key={t.id}
              role={t.type === "error" ? "alert" : "status"}
              className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl bg-white p-4 shadow-cardhover ring-1 ${s.ring} animate-toast-in dark:bg-slate-900`}
            >
              <span className={`absolute inset-y-0 left-0 w-1 ${s.bar}`} aria-hidden="true" />
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.iconColor}`} />
              <div className="min-w-0 flex-1">
                {t.title && (
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white mb-0.5">
                    {t.title}
                  </p>
                )}
                <p className="text-sm font-medium leading-snug text-slate-700 dark:text-slate-200">
                  {t.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(t.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
