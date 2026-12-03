/**
 * Peru has no daylight saving: America/Lima is always UTC-5.
 * "Today" in reports must follow the business timezone, not the server's.
 */
const LIMA_OFFSET_MS = -5 * 60 * 60 * 1000;

/** YYYY-MM-DD for the Lima calendar day containing the given instant. */
export function limaDateKey(d: Date): string {
  return new Date(d.getTime() + LIMA_OFFSET_MS).toISOString().slice(0, 10);
}

/** UTC instant at which the Lima day (YYYY-MM-DD) starts. */
export function limaDayStart(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000-05:00`);
}

/** UTC instant at which the Lima day (YYYY-MM-DD) ends. */
export function limaDayEnd(dateKey: string): Date {
  return new Date(`${dateKey}T23:59:59.999-05:00`);
}

export function addDaysKey(dateKey: string, days: number): string {
  const d = new Date(`${dateKey}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
