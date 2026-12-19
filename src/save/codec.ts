/**
 * How a save blob sits in storage: "LG1:" + base64(utf8 JSON) + "." + checksum of the JSON.
 * A plain object (the older, unencoded form) is still read, and is written back encoded on the next save.
 */
export const BLOB_PREFIX = 'LG1:';

/** FNV-1a (32 bit) of a string's UTF-16 units, as 8 hex digits. */
export function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let n = 0; n < text.length; n++) {
    hash ^= text.charCodeAt(n);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let n = 0; n < bytes.length; n += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(n, n + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let n = 0; n < binary.length; n++) bytes[n] = binary.charCodeAt(n);
  return bytes;
}

export function encodeBlob(value: unknown): string {
  const json = JSON.stringify(value) ?? 'null';
  return `${BLOB_PREFIX}${toBase64(new TextEncoder().encode(json))}.${checksum(json)}`;
}

export type Decoded = { ok: true; value: unknown; encoded: boolean } | { ok: false; reason: string };

/** Read a stored blob. Missing gives ok with undefined; a bad checksum, bad base64 or bad JSON gives ok false. */
export function decodeBlob(raw: unknown): Decoded {
  if (raw === undefined || raw === null) return { ok: true, value: undefined, encoded: false };
  if (typeof raw === 'string') {
    if (!raw.startsWith(BLOB_PREFIX)) return { ok: false, reason: 'not an encoded save' };
    const dot = raw.lastIndexOf('.');
    if (dot < BLOB_PREFIX.length) return { ok: false, reason: 'no checksum' };
    try {
      const json = new TextDecoder('utf-8', { fatal: true }).decode(fromBase64(raw.slice(BLOB_PREFIX.length, dot)));
      if (checksum(json) !== raw.slice(dot + 1)) return { ok: false, reason: 'checksum mismatch' };
      return { ok: true, value: JSON.parse(json) as unknown, encoded: true };
    } catch (error) {
      return { ok: false, reason: `decode failed: ${error instanceof Error ? error.message : String(error)}` };
    }
  }
  if (typeof raw === 'object') return { ok: true, value: raw, encoded: false };
  return { ok: false, reason: `unexpected ${typeof raw}` };
}
