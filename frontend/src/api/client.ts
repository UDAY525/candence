import { z } from 'zod';
import { AuthResponseSchema, ProblemDetailSchema, type ProblemDetail } from '../schemas/api';
import { useAuthStore } from '../stores/authStore';
import { apiUrl } from '../config/env';

export class ApiError extends Error {
  public readonly status: number;
  public readonly problem: ProblemDetail;

  constructor(status: number, problem: ProblemDetail, fallbackMessage: string) {
    super(problem.detail ?? fallbackMessage);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }

  get errorCode(): string | undefined {
    return this.problem.errorCode;
  }
}

let refreshPromise: Promise<string | null> | null = null;

/** Single-flight refresh using HttpOnly cookie scoped to /api/v1/auth. */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        useAuthStore.getState().clearSession();
        return null;
      }
      const data: unknown = await res.json();
      const parsed = AuthResponseSchema.parse(data);
      useAuthStore.getState().setSession(
        parsed.accessToken,
        parsed.user,
        parsed.personalWorkspaceId,
      );
      return parsed.accessToken;
    } catch {
      useAuthStore.getState().clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface RequestOptions<TSchema extends z.ZodTypeAny> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  schema?: TSchema;
  idempotencyKey?: string;
  skipAuth?: boolean;
  retryOn401?: boolean;
}

export async function apiRequest<TSchema extends z.ZodTypeAny>(
  path: string,
  options: RequestOptions<TSchema> = {},
): Promise<z.infer<TSchema>> {
  const {
    method = 'GET',
    body,
    schema,
    idempotencyKey,
    skipAuth = false,
    retryOn401 = true,
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const token = useAuthStore.getState().accessToken;
  if (!skipAuth && token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const init: RequestInit = {
    method,
    credentials: 'include',
    headers,
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }

  const res = await fetch(apiUrl(path), init);

  if (res.status === 401 && !skipAuth && retryOn401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiRequest(path, { ...options, retryOn401: false });
    }
  }

  if (res.status === 204) {
    return undefined as z.infer<TSchema>;
  }

  const contentType = res.headers.get('content-type') ?? '';
  const isJson = contentType.includes('json');
  const rawPayload: unknown = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null);

  if (!res.ok) {
    const parsedProblem = ProblemDetailSchema.safeParse(rawPayload);
    const problem: ProblemDetail = parsedProblem.success ? parsedProblem.data : {};
    throw new ApiError(res.status, problem, `Request failed with status ${res.status}`);
  }

  if (schema) {
    return schema.parse(rawPayload);
  }
  return rawPayload as z.infer<TSchema>;
}
