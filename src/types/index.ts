export type ApiResponse<T> = { data: T | null; meta?: Record<string, unknown>; error: { code: string; message: string; details?: unknown } | null };

