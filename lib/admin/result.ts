export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export function ok<T>(data?: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export const NOT_AUTHORIZED = "Sesi admin tidak valid. Silakan masuk kembali.";
