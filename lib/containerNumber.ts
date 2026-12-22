/* ISO 6346 container number validation (shared client + server).
   Format: 4-letter owner/category code + 6-digit serial + check digit.
   Check digit: letter values A=10..Z=38 skipping multiples of 11,
   weighted by 2^0..2^9, sum mod 11 (remainder 10 → check digit 0). */

const LETTER_VALUES: Record<string, number> = {};
{
  let v = 10;
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    if (v % 11 === 0) v += 1;
    LETTER_VALUES[ch] = v;
    v += 1;
  }
}

export function normalizeContainerNumber(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "");
}

export function containerCheckDigit(first10: string): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = first10[i];
    const val = /[A-Z]/.test(ch) ? LETTER_VALUES[ch] : Number(ch);
    sum += val * 2 ** i;
  }
  const r = sum % 11;
  return r === 10 ? 0 : r;
}

export type ContainerValidation =
  | { ok: true; number: string }
  | { ok: false; number: string; reason: "format" | "check_digit"; expectedCheckDigit?: number };

export function validateContainerNumber(raw: string): ContainerValidation {
  const number = normalizeContainerNumber(raw);
  if (!/^[A-Z]{4}\d{7}$/.test(number)) return { ok: false, number, reason: "format" };
  const expected = containerCheckDigit(number.slice(0, 10));
  if (expected !== Number(number[10])) {
    return { ok: false, number, reason: "check_digit", expectedCheckDigit: expected };
  }
  return { ok: true, number };
}
