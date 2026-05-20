import type { Migration } from './index';

// INFRA-01 — at least one migration must be registered, even at v1.
// This is intentionally a no-op; the first real schema change in Phase 2+
// replaces this with a from-1-to-2 migration alongside this entry.
export const migration001NoOp: Migration<unknown, unknown> = {
  from: 1,
  to: 1,
  run: (payload) => payload,
};
