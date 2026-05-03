import { NextResponse } from "next/server";

export type ApiErrorPayload = {
  code: string;
  message: string;
  details?: unknown;
};

export function success<T>(data: T, meta?: Record<string, unknown>) {
  return NextResponse.json({ data, meta, error: null });
}

export function failure(status: number, payload: ApiErrorPayload) {
  return NextResponse.json({ data: null, error: payload }, { status });
}

