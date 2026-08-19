import { ChurchStoreError } from '../domain/church-store.js';

/**
 * Tools return a discriminated result instead of throwing, so a denied or
 * impossible action becomes something the model can explain to the member
 * rather than an exception that aborts the whole run.
 */
export type ToolResult<T> = ({ ok: true } & T) | { ok: false; error: string; code: string };

export function failure(error: unknown): { ok: false; error: string; code: string } {
  if (error instanceof ChurchStoreError) {
    return { ok: false, error: error.message, code: error.code };
  }
  return {
    ok: false,
    error: error instanceof Error ? error.message : 'Unexpected error.',
    code: 'unknown',
  };
}

export function attempt<T extends object>(fn: () => T): ToolResult<T> {
  try {
    return { ok: true, ...fn() };
  } catch (error) {
    return failure(error);
  }
}

export function formatMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
