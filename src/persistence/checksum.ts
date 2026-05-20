import * as Crypto from 'expo-crypto';

/**
 * Canonical JSON serialization with recursively sorted object keys.
 * Synchronous and dependency-free so the golden test (01-05) can reuse it to
 * produce a stable hash regardless of insertion order. Arrays preserve order
 * (order is semantically meaningful); only object keys are sorted.
 */
export function canonicalize(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj) ?? 'null';
  }
  if (Array.isArray(obj)) {
    return `[${obj.map((v) => canonicalize(v)).join(',')}]`;
  }
  const keys = Object.keys(obj as Record<string, unknown>).sort();
  const entries = keys.map(
    (k) => `${JSON.stringify(k)}:${canonicalize((obj as Record<string, unknown>)[k])}`,
  );
  return `{${entries.join(',')}}`;
}

/**
 * SHA-256 of the canonicalized payload. Async because expo-crypto's native
 * digest is async; callers (MmkvSaveStore.write/writeBackup) await it.
 */
export async function computeChecksum(payload: unknown): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, canonicalize(payload));
}
