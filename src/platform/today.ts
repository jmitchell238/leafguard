/** The device's local calendar date as 'YYYY-MM-DD'. Render layer only: the sim never reads the clock. */
export function localDateString(now: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function today(): string {
  return localDateString(new Date());
}

/** The date this many days after `date` (or before, when negative). Both are 'YYYY-MM-DD'. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
