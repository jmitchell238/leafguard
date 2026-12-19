import { decodeBlob } from '../../src/save/codec';

/** What a store holds under a key, decoded (saves are kept as encoded strings). */
export function stored(values: Map<string, unknown>, key: string): unknown {
  const decoded = decodeBlob(values.get(key));
  return decoded.ok ? decoded.value : undefined;
}
