import type {
  ApiResponse,
  AuthSession,
  AuthTokens,
  AuthUser,
  PaginatedResponse,
} from '@venue-manager/types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string,
    public meta?: Record<string, unknown>,
    /** Field-level validation messages from the API (`details` on 400 VALIDATION_ERROR). */
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Matches API default `UPLOAD_MAX_IMAGE_BYTES` (50 MB). */
export const MAX_IMAGE_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_IMAGE_UPLOAD_MB = 50;

export function imageTooLargeMessage(opts?: { fileName?: string; sizeBytes?: number }) {
  const maxMb = MAX_IMAGE_UPLOAD_MB;
  const name = opts?.fileName?.trim();
  const sizeMb =
    opts?.sizeBytes != null && opts.sizeBytes > 0
      ? (opts.sizeBytes / (1024 * 1024)).toFixed(1)
      : null;
  if (name && sizeMb) {
    return `"${name}" is ${sizeMb} MB. Images must be ${maxMb} MB or smaller.`;
  }
  if (name) {
    return `"${name}" is larger than ${maxMb} MB. Please choose an image of ${maxMb} MB or less.`;
  }
  return `This image is larger than ${maxMb} MB. Please choose a file of ${maxMb} MB or less.`;
}

function assertImageUploadSize(file: File | Blob) {
  if (typeof file.size !== 'number' || file.size <= MAX_IMAGE_UPLOAD_BYTES) return;
  const fileName = 'name' in file && typeof file.name === 'string' ? file.name : undefined;
  throw new ApiError(imageTooLargeMessage({ fileName, sizeBytes: file.size }), 400, 'FILE_TOO_LARGE');
}

function throwIfUploadResponseFailed(
  response: Response,
  data: Record<string, unknown>,
  fallback: string,
) {
  if (response.status === 413 || data.code === 'FILE_TOO_LARGE') {
    throw new ApiError(
      (typeof data.error === 'string' && data.error) || imageTooLargeMessage(),
      response.status,
      'FILE_TOO_LARGE',
    );
  }
  if (!response.ok) {
    throw new ApiError(
      (typeof data.error === 'string' && data.error) ||
        (typeof data.message === 'string' && data.message) ||
        fallback,
      response.status,
      typeof data.code === 'string' ? data.code : undefined,
      data.meta && typeof data.meta === 'object' ? (data.meta as Record<string, unknown>) : undefined,
      data.details && typeof data.details === 'object'
        ? (data.details as Record<string, string[]>)
        : undefined,
    );
  }
}

/** Dispatched on `window` when the client clears auth (failed refresh / force logout). */
export const AUTH_CLEARED_EVENT = 'vm:auth-cleared';

function notifyAuthCleared(reason: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_CLEARED_EVENT, { detail: { reason } }));
}

export interface TokenStore {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  getSession(): AuthSession | null;
  setSession(session: AuthSession): void;
  setTokens(tokens: AuthTokens): void;
  clear(): void;
}

/** Flat session shape: { user, accessToken, refreshToken }. Migrates legacy { user, tokens } if present. */
export function createLocalStorageTokenStore(storageKey: string): TokenStore {
  const readRaw = (): AuthSession | null => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthSession & {
        tokens?: AuthTokens;
      };
      if (parsed?.user && parsed.accessToken && parsed.refreshToken) {
        return {
          user: parsed.user,
          accessToken: parsed.accessToken,
          refreshToken: parsed.refreshToken,
        };
      }
      // Legacy nested tokens (customer-app pre-auth hardening)
      if (parsed?.user && parsed.tokens?.accessToken && parsed.tokens?.refreshToken) {
        const migrated: AuthSession = {
          user: parsed.user,
          accessToken: parsed.tokens.accessToken,
          refreshToken: parsed.tokens.refreshToken,
        };
        localStorage.setItem(storageKey, JSON.stringify(migrated));
        return migrated;
      }
      return null;
    } catch {
      return null;
    }
  };

  return {
    getAccessToken() {
      return readRaw()?.accessToken ?? null;
    },
    getRefreshToken() {
      return readRaw()?.refreshToken ?? null;
    },
    getSession() {
      return readRaw();
    },
    setSession(session) {
      if (typeof window === 'undefined') return;
      localStorage.setItem(storageKey, JSON.stringify(session));
    },
    setTokens(tokens) {
      if (typeof window === 'undefined') return;
      const current = readRaw();
      if (!current?.user) return;
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          user: current.user,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        } satisfies AuthSession),
      );
    },
    clear() {
      if (typeof window === 'undefined') return;
      localStorage.removeItem(storageKey);
    },
  };
}

function resolveDefaultBaseUrl(): string {
  try {
    const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string> }).env;
    if (viteEnv?.VITE_API_URL) return viteEnv.VITE_API_URL;
  } catch {
    // not in Vite
  }
  if (typeof process !== 'undefined' && process.env) {
    return (
      process.env.VITE_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:4000/api/v1'
    );
  }
  return 'http://localhost:4000/api/v1';
}

type RequestOptions = RequestInit & { skipAuth?: boolean; skipRefresh?: boolean };

export class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private tokenStore: TokenStore | null = null;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(baseUrl: string, tokenStore?: TokenStore) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.tokenStore = tokenStore ?? null;
  }

  setTokenStore(store: TokenStore | null) {
    this.tokenStore = store;
  }

  setAccessToken(token: string | null) {
    this.accessToken = token;
  }

  private resolveAccessToken() {
    return this.accessToken || this.tokenStore?.getAccessToken() || null;
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (!options.skipAuth) {
      const token = this.resolveAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers,
      });
    } catch {
      throw new ApiError('Unable to reach server. Is the API running on port 4000?', 0);
    }

    if (response.status === 401 && !options.skipAuth && !options.skipRefresh) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.request<T>(path, { ...options, skipRefresh: true });
      }
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(
        data.error || data.message || 'Request failed',
        response.status,
        data.code,
        data.meta && typeof data.meta === 'object'
          ? (data.meta as Record<string, unknown>)
          : undefined,
        data.details && typeof data.details === 'object'
          ? (data.details as Record<string, string[]>)
          : undefined,
      );
    }

    return data as T;
  }

  private async tryRefresh(): Promise<boolean> {
    if (!this.tokenStore) return false;
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      const refreshToken = this.tokenStore?.getRefreshToken();
      if (!refreshToken) return false;
      try {
        const res = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.tokenStore?.clear();
          this.accessToken = null;
          notifyAuthCleared('refresh_failed');
          return false;
        }
        const tokens = json.data as AuthTokens;
        this.accessToken = tokens.accessToken;
        this.tokenStore?.setTokens(tokens);
        return true;
      } catch {
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  /** Authenticated/unauthenticated request that returns response `data` payload. */
  async requestData<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const res = await this.request<ApiResponse<T>>(path, options);
    if (res.data === undefined) {
      throw new ApiError(res.error || 'Empty response');
    }
    return res.data;
  }

  async get<T>(path: string, params?: Record<string, string | number | boolean | undefined>) {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) searchParams.set(key, String(value));
      });
    }
    const query = searchParams.toString();
    return this.request<ApiResponse<T>>(`${path}${query ? `?${query}` : ''}`);
  }

  async post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<ApiResponse<T>>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  async put<T>(path: string, body?: unknown) {
    return this.request<ApiResponse<T>>(path, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async patch<T>(path: string, body?: unknown) {
    return this.request<ApiResponse<T>>(path, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(path: string) {
    return this.request<ApiResponse<T>>(path, { method: 'DELETE' });
  }

  async getPaginated<T>(
    path: string,
    params?: Record<string, string | number | boolean | undefined>,
  ) {
    return this.get<PaginatedResponse<T>>(path, params);
  }

  // ── Auth helpers ──────────────────────────────────────────────────────────

  async login(email: string, password: string) {
    const session = await this.requestData<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
      skipRefresh: true,
    });
    this.accessToken = session.accessToken;
    this.tokenStore?.setSession(session);
    return session;
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.requestData<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async register(payload: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
  }) {
    const session = await this.requestData<AuthSession>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
      skipRefresh: true,
    });
    this.accessToken = session.accessToken;
    this.tokenStore?.setSession(session);
    return session;
  }

  async requestOtp(phone: string) {
    return this.requestData<{ message: string; expiresIn: number }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
      skipAuth: true,
      skipRefresh: true,
    });
  }

  async verifyOtp(phone: string, otp: string) {
    const session = await this.requestData<AuthSession>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
      skipAuth: true,
      skipRefresh: true,
    });
    this.accessToken = session.accessToken;
    this.tokenStore?.setSession(session);
    return session;
  }

  async getProfile() {
    return this.requestData<AuthUser>('/auth/me');
  }

  // ── Notifications ─────────────────────────────────────────────────────────

  async listNotifications(unreadOnly = false) {
    return this.requestData<
      Array<{
        id: string;
        type: string;
        title: string;
        message: string;
        data?: Record<string, unknown> | null;
        isRead: boolean;
        readAt?: string | null;
        createdAt: string;
      }>
    >(`/notifications${unreadOnly ? '?unread=true' : ''}`);
  }

  async getUnreadNotificationCount() {
    const data = await this.requestData<{ count: number }>('/notifications/unread-count');
    return data.count;
  }

  async markNotificationRead(id: string) {
    return this.requestData<{ read: boolean }>(`/notifications/${id}/read`, {
      method: 'POST',
    });
  }

  async markAllNotificationsRead() {
    return this.requestData<{ read: boolean; count: number }>('/notifications/read-all', {
      method: 'POST',
    });
  }

  async deleteNotification(id: string) {
    return this.requestData<{ deleted: boolean }>(`/notifications/${id}`, {
      method: 'DELETE',
    });
  }

  /**
   * Upload media into the Evanto folder map.
   * Required: entityType, entityId, category (+ file).
   */
  async uploadFile(
    file: File | Blob,
    opts: {
      entityType: 'business' | 'vendor' | 'user' | 'wedding' | 'temp';
      entityId: string;
      category: string;
      fieldName?: string;
    },
  ) {
    assertImageUploadSize(file);
    const fieldName = opts.fieldName ?? 'file';
    const form = new FormData();
    form.append(fieldName, file);
    form.append('entityType', opts.entityType);
    form.append('entityId', opts.entityId);
    form.append('category', opts.category);

    const headers: Record<string, string> = {};
    const token = this.resolveAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/uploads`, {
        method: 'POST',
        headers,
        body: form,
      });
    } catch {
      throw new ApiError('Unable to reach server. Is the API running on port 4000?', 0);
    }

    if (response.status === 401) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.uploadFile(file, opts);
      }
    }

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    throwIfUploadResponseFailed(response, data, 'Upload failed');
    if (data.data === undefined) {
      throw new ApiError((typeof data.error === 'string' && data.error) || 'Empty upload response');
    }
    return data.data as {
      id: string;
      url: string;
      secureUrl: string;
      publicId: string;
      assetId: string | null;
      width: number | null;
      height: number | null;
      format: string | null;
      bytes: number;
      resourceType: 'image' | 'raw';
      mimeType: string;
      originalName: string;
      storage: 'cloudinary' | 'local';
      folder: string;
      entityType: string;
      entityId: string;
      category: string;
    };
  }

  /** Replace a singular asset (logo, cover, avatar, profile). */
  async replaceMedia(
    file: File | Blob,
    opts: {
      entityType: 'business' | 'vendor' | 'user' | 'wedding' | 'temp';
      entityId: string;
      category: string;
      previousPublicId?: string;
      fieldName?: string;
    },
  ) {
    assertImageUploadSize(file);
    const fieldName = opts.fieldName ?? 'file';
    const form = new FormData();
    form.append(fieldName, file);
    form.append('entityType', opts.entityType);
    form.append('entityId', opts.entityId);
    form.append('category', opts.category);
    if (opts.previousPublicId) form.append('previousPublicId', opts.previousPublicId);

    const headers: Record<string, string> = {};
    const token = this.resolveAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/uploads/replace`, {
        method: 'POST',
        headers,
        body: form,
      });
    } catch {
      throw new ApiError('Unable to reach server. Is the API running on port 4000?', 0);
    }

    if (response.status === 401) {
      const refreshed = await this.tryRefresh();
      if (refreshed) return this.replaceMedia(file, opts);
    }

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    throwIfUploadResponseFailed(response, data, 'Replace failed');
    return data.data;
  }

  /** Delete a Cloudinary asset by public_id. */
  async deleteMedia(publicId: string) {
    return this.requestData<{ deleted: boolean; publicId: string }>('/uploads', {
      method: 'DELETE',
      body: JSON.stringify({ publicId }),
    });
  }

  async logout() {
    const refreshToken = this.tokenStore?.getRefreshToken() ?? undefined;
    try {
      await this.post('/auth/logout', { refreshToken }, { skipRefresh: true });
    } catch {
      // still clear local session
    } finally {
      this.accessToken = null;
      this.tokenStore?.clear();
    }
  }
}

export function createApiClient(baseUrl?: string, tokenStore?: TokenStore) {
  return new ApiClient(baseUrl || resolveDefaultBaseUrl(), tokenStore);
}

export const api = createApiClient();

export type { AuthSession, AuthTokens, AuthUser };
