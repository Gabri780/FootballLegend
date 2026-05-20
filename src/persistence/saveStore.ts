/**
 * The persistence seam (CD-07). Phase 7's CloudSyncSaveStore is a *decorator*
 * over MmkvSaveStore implementing this same interface — do NOT add cloud logic
 * here. Keeping the shape minimal is what enables the swap without touching
 * callers in the boot path (01-01b) or season loop (01-04a).
 */
export interface SaveStore {
  read(): Promise<unknown | null>;
  write(payload: unknown): Promise<void>;
  readBackup(): Promise<unknown | null>;
  writeBackup(payload: unknown): Promise<void>;
  rotateBackup(): Promise<void>;
  clear(): Promise<void>; // for "Start new career" after load failure
}
