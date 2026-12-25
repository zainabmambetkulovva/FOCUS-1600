"use client";
import { Lori, type LoriMood } from "./Lori";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cn("card rounded-[26px] bg-card hairline", onClick && "cursor-pointer active:scale-[0.99] transition-transform", className)}
    >
      {children}
    </div>
  );
}

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "success";

export function Button({
  children,
  onClick,
  variant = "secondary",
  className,
  disabled,
  type = "button",
  size = "md",
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  size?: "sm" | "md" | "lg";
  ariaLabel?: string;
}) {
  const v: Record<BtnVariant, string> = {
    primary: "bg-gradient-to-br from-[#5B52FF] to-[#3F33D6] text-white shadow-[0_10px_30px_-10px_rgba(91, 82, 255,0.7)]",
    secondary: "bg-card-2 text-fg hairline",
    ghost: "bg-transparent text-muted",
    danger: "bg-danger/15 text-danger",
    success: "bg-success/15 text-success",
  };
  const s = { sm: "h-9 px-3 text-[13px] rounded-xl", md: "h-11 px-4 text-[15px] rounded-2xl", lg: "h-14 px-6 text-[17px] rounded-[26px]" };
  return (
    <motion.button
      type={type}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold select-none transition-opacity disabled:opacity-40",
        v[variant],
        s[size],
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 10,
  color = "url(#ringGrad)",
  track = "var(--ring-track)",
  children,
  gradient = ["#A78BFA", "#3F33D6"],
}: {
  value: number; // 0..1
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
  gradient?: [string, string];
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const id = `g${gradient.join("").replace(/#/g, "")}`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={gradient[0]} />
            <stop offset="100%" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color === "url(#ringGrad)" ? `url(#${id})` : color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: "spring", stiffness: 60, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  full,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  full?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              "relative w-full max-w-lg bg-elev rounded-t-[32px] hairline flex flex-col",
              full ? "h-[92dvh]" : "max-h-[88dvh]",
            )}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="pt-2.5 pb-1 flex justify-center">
              <div className="h-1.5 w-10 rounded-full bg-line-strong" />
            </div>
            <div className="flex items-center justify-between px-5 pb-3 pt-1">
              <h2 className="text-[19px] font-bold tracking-tight">{title}</h2>
              <button onClick={onClose} aria-label="Закрыть" className="h-8 w-8 rounded-full bg-card-2 flex items-center justify-center text-muted">
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]" onPointerDownCapture={(e) => e.stopPropagation()}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("relative flex rounded-2xl bg-card-2 p-1 hairline", className)}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn("relative flex-1 h-9 text-[13px] font-semibold rounded-xl z-10 transition-colors", value === o.value ? "text-fg" : "text-muted")}
        >
          {value === o.value && (
            <motion.span layoutId={`seg-${options.map((x) => x.value).join("")}`} className="absolute inset-0 rounded-xl bg-card shadow-sm hairline -z-10" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-[31px] w-[51px] rounded-full transition-colors shrink-0", checked ? "bg-accent" : "bg-line-strong")}
    >
      <motion.span
        className="absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow"
        animate={{ x: checked ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 600, damping: 35 }}
      />
    </button>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between px-1 mb-2.5 mt-7">
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{children}</h3>
      {action}
    </div>
  );
}

export function Row({
  icon,
  title,
  subtitle,
  right,
  onClick,
  danger,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp onClick={onClick} className={cn("w-full flex items-center gap-3 px-4 py-3.5 text-left", onClick && "active:bg-card-2 transition-colors")}>
      {icon && <div className="h-8 w-8 rounded-[14px] bg-accent-soft text-accent flex items-center justify-center shrink-0">{icon}</div>}
      <div className="flex-1 min-w-0">
        <div className={cn("text-[15px] font-medium truncate", danger && "text-danger")}>{title}</div>
        {subtitle && <div className="text-[13px] text-muted mt-0.5">{subtitle}</div>}
      </div>
      {right}
    </Comp>
  );
}

export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-[26px] bg-card hairline divide-y divide-[var(--line)] overflow-hidden", className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, right, mood = "happy" }: { title: string; subtitle?: ReactNode; right?: ReactNode; mood?: LoriMood | null }) {
  return (
    <header className="hero safe-top px-5 pb-6 rounded-b-[36px] flex items-center justify-between gap-3 shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
      <div className="min-w-0 pt-4">
        {subtitle && <div className="text-[13px] font-semibold text-white/80 uppercase tracking-[0.08em]">{subtitle}</div>}
        <h1 className="text-[30px] leading-tight font-extrabold tracking-tight">{title}</h1>
      </div>
      <div className="flex items-center gap-2 shrink-0 pt-3">
        {right}
        {mood && <Lori mood={mood} size={56} bodyOnly />}
      </div>
    </header>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block mb-3.5">
      <span className="block text-[13px] text-muted mb-1.5 px-1">{label}</span>
      {children}
      {hint && <span className="block text-[12px] text-faint mt-1 px-1">{hint}</span>}
    </label>
  );
}

export function Empty({ icon, title, text, mood = "happy" }: { icon?: ReactNode; title: string; text?: string; mood?: LoriMood }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-6">
      {icon ? <div className="h-14 w-14 rounded-[20px] bg-accent-soft text-accent flex items-center justify-center mb-3">{icon}</div> : <div className="mb-2"><Lori mood={mood} size={76} bodyOnly /></div>}
      <div className="font-semibold">{title}</div>
      {text && <div className="text-[14px] text-muted mt-1 max-w-[280px]">{text}</div>}
    </div>
  );
}

export function Pill({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[12px] font-semibold", className)}
      style={color ? { background: `${color}22`, color } : undefined}
    >
      {children}
    </span>
  );
}

/* ---------- Тосты ---------- */
interface ToastItem {
  id: number;
  text: string;
  kind: "info" | "error" | "success";
  action?: { label: string; run: () => void };
}
const ToastCtx = createContext<(t: Omit<ToastItem, "id">) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { ...t, id }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), t.action ? 8000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed left-0 right-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: -40, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -30, opacity: 0 }}
              className={cn(
                "pointer-events-auto glass hairline rounded-2xl px-4 py-3 text-[14px] font-medium shadow-xl max-w-md w-full flex items-center gap-3",
                t.kind === "error" && "text-danger",
                t.kind === "success" && "text-success",
              )}
            >
              <span className="flex-1">{t.text}</span>
              {t.action && (
                <button className="text-accent font-semibold" onClick={t.action.run}>
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function ConfirmSheet({
  open,
  onClose,
  title,
  text,
  confirmLabel,
  onConfirm,
  requireText,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  requireText?: string;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-[15px] text-muted mb-4">{text}</p>
      {requireText && (
        <Field label={`Введите «${requireText}» для подтверждения`}>
          <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </Field>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onClose}>
          Отмена
        </Button>
        <Button
          className="flex-1"
          variant="danger"
          disabled={busy || (!!requireText && typed.trim() !== requireText)}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              onClose();
            } finally {
              setBusy(false);
              setTyped("");
            }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  );
}
