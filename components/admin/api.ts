export const ADMIN_TOKEN_KEY = "ort:admin-token";

export class AdminApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Запрос к API администратора с токеном сессии. */
export async function adminCall<T>(path: string, token: string, method: "GET" | "POST", query = "", body?: unknown): Promise<T> {
  const res = await fetch(`${path}${query}`, { method, headers: { "Content-Type": "application/json", "X-Admin-Token": token }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new AdminApiError(res.status, (json as { error?: string }).error ?? `Ошибка ${res.status}`);
  return json as T;
}
