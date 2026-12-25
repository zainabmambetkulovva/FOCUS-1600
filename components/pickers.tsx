"use client";
/**
 * Свои выпадающие списки, календарь и выбор времени в стиле приложения
 * (вместо системных <select>, <input type="date"> и <input type="time">).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "./ui";

/* ---------- Нижняя панель (своя, чтобы открываться поверх других панелей) ---------- */

function Panel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
          <motion.div className="absolute inset-0 bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative w-full max-w-md bg-elev hairline rounded-t-[32px] sm:rounded-[28px] flex flex-col max-h-[80dvh] shadow-2xl"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[var(--line-strong)] sm:hidden" />
            <div className="px-5 pt-3 pb-2 text-[16px] font-bold">{title}</div>
            <div className="overflow-y-auto px-3 pb-[max(env(safe-area-inset-bottom),14px)]">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Trigger({
  onClick,
  children,
  icon,
  placeholder,
  disabled,
  compact,
  className,
  ariaLabel,
}: {
  onClick: () => void;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      className={cn(
        compact
          ? "h-8 rounded-full bg-card-2 hairline text-[12px] px-3 inline-flex items-center gap-1.5"
          : "field flex items-center justify-between gap-2 text-left w-full",
        "active:scale-[0.99] transition-transform disabled:opacity-50",
        className,
      )}
    >
      <span className={cn("truncate", !children && "text-faint")}>{children ?? placeholder ?? "Выбрать"}</span>
      {icon ?? <ChevronDown size={compact ? 14 : 18} className="text-muted shrink-0" />}
    </button>
  );
}

/* ---------- Выпадающий список ---------- */

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  color?: string;
}

export function SelectField({
  value,
  onChange,
  options,
  title,
  placeholder,
  disabled,
  compact,
  className,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  title?: string;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <Trigger onClick={() => setOpen(true)} disabled={disabled} compact={compact} className={className} placeholder={placeholder} ariaLabel={ariaLabel ?? title}>
        {current ? (
          <span className="inline-flex items-center gap-2">
            {current.color && <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: current.color }} />}
            {current.label}
          </span>
        ) : undefined}
      </Trigger>
      <Panel open={open} onClose={() => setOpen(false)} title={title ?? ariaLabel ?? "Выберите"}>
        <div className="grid gap-1 pb-1">
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <motion.button
                key={o.value || `empty-${i}`}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 12) * 0.015 }}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={cn("flex items-center gap-3 rounded-2xl px-4 min-h-12 py-2.5 text-left transition-colors", on ? "bg-accent-soft" : "active:bg-card-2 hover:bg-card")}
              >
                {o.color && <span className="h-3 w-3 rounded-full shrink-0" style={{ background: o.color }} />}
                <span className="flex-1 min-w-0">
                  <span className={cn("block text-[15px]", on ? "font-semibold text-fg" : "text-fg")}>{o.label}</span>
                  {o.hint && <span className="block text-[12px] text-muted">{o.hint}</span>}
                </span>
                {on && <Check size={18} className="text-accent shrink-0" />}
              </motion.button>
            );
          })}
        </div>
      </Panel>
    </>
  );
}

/* ---------- Календарь ---------- */

const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
function todayKey() {
  const d = new Date();
  return keyOf(d.getFullYear(), d.getMonth(), d.getDate());
}
export function formatDateRu(v: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? "");
  return m ? `${Number(m[3])} ${MONTHS_GEN[Number(m[2]) - 1]} ${m[1]}` : "";
}

export function DateField({
  value,
  onChange,
  min,
  max,
  placeholder = "Выберите дату",
  title = "Дата",
  clearable = true,
  startYear,
  onClose,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  title?: string;
  clearable?: boolean;
  /** Год, который показать, если дата не выбрана (например, для даты рождения). */
  startYear?: number;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    onClose?.();
  };
  return (
    <>
      <Trigger onClick={() => setOpen(true)} placeholder={placeholder} icon={<Calendar size={18} className="text-muted shrink-0" />} ariaLabel={title}>
        {value ? formatDateRu(value) : undefined}
      </Trigger>
      <Panel open={open} onClose={close} title={title}>
        {open && (
          <CalendarBody
            value={value}
            min={min}
            max={max}
            startYear={startYear}
            clearable={clearable}
            onPick={(v) => {
              onChange(v);
              close();
            }}
          />
        )}
      </Panel>
    </>
  );
}

function CalendarBody({ value, min, max, startYear, clearable, onPick }: { value: string | null; min?: string; max?: string; startYear?: number; clearable: boolean; onPick: (v: string | null) => void }) {
  const init = value ? new Date(`${value}T00:00:00`) : startYear ? new Date(startYear, 0, 1) : new Date();
  const [y, setY] = useState(init.getFullYear());
  const [m, setM] = useState(init.getMonth());
  const [mode, setMode] = useState<"days" | "years">("days");
  const [dir, setDir] = useState(0);
  const yearsRef = useRef<HTMLDivElement>(null);

  const cells = useMemo(() => {
    const first = (new Date(y, m, 1).getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const out: (number | null)[] = Array.from({ length: first }, () => null);
    for (let d = 1; d <= days; d++) out.push(d);
    while (out.length % 7) out.push(null);
    return out;
  }, [y, m]);

  const minY = min ? Number(min.slice(0, 4)) : 1950;
  const maxY = max ? Number(max.slice(0, 4)) : new Date().getFullYear() + 5;
  const years = useMemo(() => Array.from({ length: maxY - minY + 1 }, (_, i) => maxY - i), [minY, maxY]);
  useEffect(() => {
    if (mode === "years") yearsRef.current?.querySelector("[data-on='1']")?.scrollIntoView({ block: "center" });
  }, [mode]);

  const shift = (d: number) => {
    setDir(d);
    const nm = m + d;
    if (nm < 0) {
      setM(11);
      setY(y - 1);
    } else if (nm > 11) {
      setM(0);
      setY(y + 1);
    } else setM(nm);
  };
  const today = todayKey();
  const allowed = (k: string) => (!min || k >= min) && (!max || k <= max);

  return (
    <div className="px-2 pb-2">
      <div className="flex items-center justify-between mb-2">
        <button type="button" onClick={() => setMode(mode === "days" ? "years" : "days")} className="h-10 px-3 rounded-xl text-[16px] font-semibold flex items-center gap-1.5 active:bg-card-2">
          {MONTHS[m]} {y}
          <ChevronDown size={16} className={cn("text-muted transition-transform", mode === "years" && "rotate-180")} />
        </button>
        {mode === "days" && (
          <div className="flex gap-1">
            <button type="button" aria-label="Предыдущий месяц" onClick={() => shift(-1)} className="h-10 w-10 rounded-xl flex items-center justify-center bg-card-2 hairline active:scale-95 transition-transform">
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Следующий месяц" onClick={() => shift(1)} className="h-10 w-10 rounded-xl flex items-center justify-center bg-card-2 hairline active:scale-95 transition-transform">
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {mode === "years" ? (
        <div ref={yearsRef} className="grid grid-cols-4 gap-2 max-h-[300px] overflow-y-auto py-1">
          {years.map((yy) => (
            <button
              key={yy}
              type="button"
              data-on={yy === y ? "1" : "0"}
              onClick={() => {
                setY(yy);
                setMode("days");
              }}
              className={cn("h-11 rounded-xl text-[15px] font-semibold tabular", yy === y ? "bg-accent text-white" : "bg-card-2 hairline text-fg")}
            >
              {yy}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-muted mb-1">
            {WD.map((d) => (
              <div key={d} className="h-8 flex items-center justify-center">
                {d}
              </div>
            ))}
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={`${y}-${m}`}
              initial={{ opacity: 0, x: dir * 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -30 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-7 gap-1"
            >
              {cells.map((d, i) => {
                if (!d) return <div key={i} />;
                const k = keyOf(y, m, d);
                const on = k === value;
                const ok = allowed(k);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!ok}
                    onClick={() => onPick(k)}
                    className={cn(
                      "h-11 rounded-xl text-[15px] tabular font-medium transition-colors",
                      on ? "bg-gradient-to-br from-[#5B52FF] to-[#3F33D6] text-white font-bold" : k === today ? "text-accent font-bold bg-accent-soft" : "text-fg active:bg-card-2",
                      !ok && "opacity-25",
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </>
      )}

      <div className="flex items-center justify-between mt-3 px-1">
        {clearable ? (
          <button type="button" onClick={() => onPick(null)} className="h-10 px-3 text-[14px] font-semibold text-muted">
            Очистить
          </button>
        ) : (
          <span />
        )}
        {allowed(today) && (
          <button type="button" onClick={() => onPick(today)} className="h-10 px-3 text-[14px] font-semibold text-accent">
            Сегодня
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- Время ---------- */

export function TimeField({ value, onChange, title = "Время", placeholder = "--:--", step = 5 }: { value: string; onChange: (v: string) => void; title?: string; placeholder?: string; step?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Trigger onClick={() => setOpen(true)} placeholder={placeholder} icon={<Clock size={17} className="text-muted shrink-0" />} className="tabular" ariaLabel={title}>
        {/^\d{2}:\d{2}$/.test(value) ? value : undefined}
      </Trigger>
      <Panel open={open} onClose={() => setOpen(false)} title={title}>
        {open && (
          <TimeBody
            value={value}
            step={step}
            onPick={(v) => {
              onChange(v);
              setOpen(false);
            }}
          />
        )}
      </Panel>
    </>
  );
}

function TimeBody({ value, step, onPick }: { value: string; step: number; onPick: (v: string) => void }) {
  const m0 = /^(\d{2}):(\d{2})$/.exec(value);
  const [h, setH] = useState(m0 ? Number(m0[1]) : 8);
  const [mi, setMi] = useState(m0 ? Number(m0[2]) : 0);
  const minutes = useMemo(() => {
    const list = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
    if (!list.includes(mi)) list.push(mi);
    return list.sort((a, b) => a - b);
  }, [step, mi]);
  const hRef = useRef<HTMLDivElement>(null);
  const mRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    hRef.current?.querySelector("[data-on='1']")?.scrollIntoView({ block: "center" });
    mRef.current?.querySelector("[data-on='1']")?.scrollIntoView({ block: "center" });
  }, []);
  const col = (ref: React.RefObject<HTMLDivElement | null>, list: number[], cur: number, set: (n: number) => void) => (
    <div ref={ref} className="h-[240px] overflow-y-auto flex-1 grid gap-1 content-start rounded-2xl bg-card p-1.5 hairline">
      {list.map((n) => (
        <button
          key={n}
          type="button"
          data-on={n === cur ? "1" : "0"}
          onClick={() => set(n)}
          className={cn("h-11 rounded-xl text-[17px] tabular font-semibold transition-colors", n === cur ? "bg-accent text-white" : "text-fg active:bg-card-2")}
        >
          {pad(n)}
        </button>
      ))}
    </div>
  );
  return (
    <div className="px-2 pb-2">
      <div className="text-center text-[34px] font-bold tabular mb-3">
        {pad(h)}:{pad(mi)}
      </div>
      <div className="flex gap-3">
        {col(hRef, Array.from({ length: 24 }, (_, i) => i), h, setH)}
        {col(mRef, minutes, mi, setMi)}
      </div>
      <button type="button" onClick={() => onPick(`${pad(h)}:${pad(mi)}`)} className="mt-4 w-full h-12 rounded-2xl bg-gradient-to-br from-[#5B52FF] to-[#3F33D6] text-white font-semibold text-[16px] active:scale-[0.99] transition-transform">
        Готово
      </button>
    </div>
  );
}
