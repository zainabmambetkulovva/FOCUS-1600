"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";
import { syncStore } from "./sync";
import { getCreds } from "./device";
import { settingsIdFor } from "./seed";
import { dateKey } from "../time";
import type { Settings } from "../types";

/**
 * Текущее время, обновляемое по границе секунды. Значение всегда берётся из Date.now(),
 * поэтому после фона/блокировки экрана время сразу корректно (пересчёт на visibilitychange/pageshow/focus).
 * До монтирования возвращает null — это исключает ошибки гидратации.
 */
export function useNow(intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      timer = setTimeout(tick, intervalMs - (t % intervalMs) + 5);
    };
    tick();
    const wake = () => {
      clearTimeout(timer);
      tick();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("focus", wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("focus", wake);
    };
  }, [intervalMs]);
  return now;
}

/** Ключ сегодняшней даты в Бишкеке; меняется в полночь. */
export function useToday(): string | null {
  const now = useNow(15_000);
  return now === null ? null : dateKey(now);
}

export function useSyncState() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.get, syncStore.server);
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => {
    const { deviceId } = await getCreds();
    return db().settings.get(settingsIdFor(deviceId));
  }, []);
}

export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

export { useLiveQuery };
