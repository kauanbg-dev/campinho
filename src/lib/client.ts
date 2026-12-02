export async function api<T>(
  path: string,
  options: { method?: string; token?: string | null; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error("Sem conexão. Tenta de novo.");
  }
  const data = (await response.json().catch(() => null)) as { error?: unknown } | null;
  if (!response.ok) {
    throw new Error(
      data && typeof data.error === "string" ? data.error : "Não deu para completar agora. Tenta de novo.",
    );
  }
  return data as T;
}

export function tokenKey(code: string): string {
  return `campinho:${code.toUpperCase()}`;
}

export function readStoredToken(code: string): string | null {
  try {
    return localStorage.getItem(tokenKey(code));
  } catch {
    return null;
  }
}

export function storeToken(code: string, token: string): void {
  localStorage.setItem(tokenKey(code), token);
}

export function clearToken(code: string): void {
  localStorage.removeItem(tokenKey(code));
}
