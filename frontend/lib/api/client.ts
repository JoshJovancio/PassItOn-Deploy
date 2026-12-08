import type { ApiErrorResponse, ApiSuccessResponse } from "@/types/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5000";

let memoryToken: string | null = null;

export function setAccessToken(token: string | null) {
  memoryToken = token;
}

export function getAccessToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullPath = normalizedPath.startsWith("/api/")
    ? `${API_BASE_URL}${normalizedPath}`
    : `${API_BASE_URL}/api/v1${normalizedPath}`;

  if (!params) return fullPath;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `${fullPath}?${qs}` : fullPath;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, params, headers, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const requestHeaders: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {}),
  };

  if (headers) {
    const extra = new Headers(headers);
    extra.forEach((val, key) => {
      requestHeaders[key] = val;
    });
  }

  const response = await fetch(buildUrl(path, params), {
    ...rest,
    credentials: "include",
    headers: requestHeaders,
    body: isFormData
      ? (body as FormData)
      : body !== undefined
        ? JSON.stringify(body)
        : undefined,
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || !payload.success) {
    const message =
      payload && "message" in payload && payload.message
        ? payload.message
        : `Request failed with status ${response.status}`;
    const errors =
      payload && "errors" in payload
        ? (payload.errors as Record<string, unknown> | undefined)
        : undefined;
    throw new ApiError(message, response.status, errors);
  }

  return payload.data;
}

export const apiClient = {
  get: <T>(
    path: string,
    params?: Record<string, string | number | boolean | undefined | null>,
  ) => apiRequest<T>(path, { method: "GET", params }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "POST", body }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
};

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getWsBaseUrl(): string {
  const explicitWs = process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, "");
  if (explicitWs) return explicitWs;
  return API_BASE_URL.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
}
