export interface ApiConfig {
  baseUrl: string;
  readonly useMockAdapter: boolean;
}

const env = (import.meta as { env?: Record<string, string | undefined> }).env;

let remotePersistenceEnabled = env?.VITE_ENABLE_REMOTE_API === 'true';
let authTokenGetter: (() => Promise<string | null>) | null = null;

export function setRemotePersistenceEnabled(enabled: boolean): void {
  remotePersistenceEnabled = enabled;
}

export function setAuthTokenGetter(getter: (() => Promise<string | null>) | null): void {
  authTokenGetter = getter;
}

export async function getAuthToken(): Promise<string | null> {
  if (!authTokenGetter) return null;
  try {
    return await authTokenGetter();
  } catch {
    return null;
  }
}

export const apiConfig: ApiConfig = {
  baseUrl: env?.VITE_API_BASE_URL || '',
  get useMockAdapter(): boolean {
    return !remotePersistenceEnabled;
  },
};

let activeStorageUserId: string | null = null;

export function setActiveStorageUser(userId: string | null): void {
  activeStorageUserId = userId;
}

export function getActiveStorageUser(): string | null {
  return activeStorageUserId;
}

export function getScopedKey(baseKey: string): string {
  return activeStorageUserId ? `${baseKey}__${activeStorageUserId}` : baseKey;
}

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(getScopedKey(key));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getScopedKey(key), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export class ApiHttpError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.code = code;
  }
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

export async function apiRequest<T>(
  endpoint: string,
  options?: RequestInit,
): Promise<T> {
  const base = apiConfig.baseUrl ? apiConfig.baseUrl.replace(/\/$/, '') : '/api';
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const token = await getAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };

  if (token && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${base}${normalizedEndpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const raw = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    message?: string;
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new ApiHttpError(
      raw.message || raw.error || `API error (${response.status}): ${response.statusText}`,
      response.status,
      raw.code,
    );
  }

  if (raw && typeof raw === 'object' && raw.success === true && 'data' in raw) {
    return raw.data as T;
  }

  return raw as T;
}
