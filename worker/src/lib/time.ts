/**
 * Datetimes are stored as UTC text "YYYY-MM-DD HH:MM:SS.SSS", the same format TypeORM
 * wrote to SQLite. Keeping it means seeded rows and new rows compare correctly as strings.
 */
export function toDb(d: Date): string {
  return d.toISOString().replace('T', ' ').replace('Z', '');
}

/** Parses a stored datetime as UTC (TypeORM's sqlite driver did the same). */
export function fromDb(value: string): Date;
export function fromDb(value: string | null): Date | null;
export function fromDb(value: string | null): Date | null {
  if (!value) return null;
  let s = value;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s += 'Z';
  return new Date(s);
}

export const isoOrNull = (value: string | null): string | null => fromDb(value)?.toISOString() ?? null;

/** "YYYY-MM-DD" part of a date column, or null. */
export const dateOnly = (value: string | null): string | null => (value ? String(value).slice(0, 10) : null);
