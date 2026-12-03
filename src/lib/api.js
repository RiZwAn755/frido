export class ApiRequestError extends Error {
  constructor(status, error) {
    super(error?.message ?? `Request failed with status ${status}`);
    this.status = status;
    this.code = error?.code ?? "UNKNOWN_ERROR";
    this.details = error?.details ?? null;
  }
}

export async function apiFetch(path, { method = "GET", body, retry = true } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiRequestError(0, {
      code: "NETWORK_ERROR",
      message: "Could not reach the server. Check your connection and try again.",
    });
  }

  if (res.status === 503 && method === "GET" && retry) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return apiFetch(path, { method, body, retry: false });
  }

  if (res.status === 204) return null;

  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiRequestError(res.status, json?.error);
  return json;
}
