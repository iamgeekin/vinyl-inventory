import { SyncError } from '../sync/backend';

/** The database refused: for friends and sharing, almost always because its rules have not been published again. */
export const isRefused = (e: unknown): boolean =>
  (e instanceof SyncError && e.detail === 'permission-denied') || (e as { code?: unknown } | null)?.code === 'permission-denied';

/** What went wrong, in words that say what to do about it. */
export function explain(e: unknown): string {
  if (isRefused(e)) {
    return 'The database does not allow this yet. Publish the newest firestore.rules in the Firebase console, as the README says, then try again.';
  }
  return e instanceof Error ? e.message : String(e);
}
