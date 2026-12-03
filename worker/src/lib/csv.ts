/**
 * Minimal CSV writer. Cells that start with = + - @ (or tab/CR) are prefixed with a
 * single quote so spreadsheets do not run them as formulas (CSV injection).
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(','));
  // BOM so Excel opens accents correctly.
  return '\uFEFF' + lines.join('\r\n');
}
