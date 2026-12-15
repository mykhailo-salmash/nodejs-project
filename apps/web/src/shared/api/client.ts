export type ApiError = { code: string; message: string; details?: unknown };

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export async function apiRequest<T>(
  path: string,
  userId: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-User": userId,
      ...(init.headers ?? {}),
    },
  });
  const body = (await response.json()) as T | ApiError;
  if (!response.ok) {
    throw body as ApiError;
  }
  return body as T;
}
