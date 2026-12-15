/**
 * Hearts override for a local playtest.
 * `dev` is false in a production build, so the URL is ignored there.
 */
export function devHeartOverride(search: string, dev: boolean): number | null {
  if (!dev) return null;
  const params = new URLSearchParams(search);
  if (params.get('dev') !== '1') return null;
  const hearts = Number(params.get('hearts'));
  if (!Number.isFinite(hearts) || hearts <= 0) return null;
  return hearts;
}
