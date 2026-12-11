import type { InvitationStatus } from '../invitations/schema.ts';
import type { MySubmission } from './schema.ts';

export type MemoriesAccess =
  /** Guest may see Approved content; may submit only when the Owner's switch is on. */
  | { view: true; submit: boolean }
  /** Nothing from Shared Memories is shown or accepted. */
  | { view: false; submit: false; reason: 'keepsake' | 'closed' | 'unavailable' };

/**
 * PRODUCT_SPEC section 4: Draft gives Guests no access; Published gives access to enabled
 * features; Keepsake disables uploads and shows only the Album, so previously Approved
 * memories are not shown either (PHASE_6 section 8.1); Closed gives only a notice.
 * Whether Closed hides Shared Memories is stated by PHASE_6 only as DRAFT, so the prototype
 * shows the closed notice and no memory content there. Open question, not decided here.
 */
export function memoriesAccess(status: InvitationStatus, submissionOpen: boolean): MemoriesAccess {
  switch (status) {
    case 'published':
      return { view: true, submit: submissionOpen };
    case 'keepsake':
      return { view: false, submit: false, reason: 'keepsake' };
    case 'closed':
      return { view: false, submit: false, reason: 'closed' };
    default:
      return { view: false, submit: false, reason: 'unavailable' };
  }
}

/** A Guest can withdraw only a Pending submission (PRODUCT_SPEC section 10). */
export const canWithdraw = (submission: Pick<MySubmission, 'status'>) =>
  submission.status === 'pending';

/** Consent is required and at least one file is needed. No count or size limit is applied. */
export const canSubmit = (fileCount: number, consent: boolean) => fileCount > 0 && consent;

/** Moves one item to a new position; out-of-range requests return the list unchanged. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const copy = [...items];
  if (from < 0 || from >= copy.length || to < 0 || to >= copy.length) return copy;
  const [moved] = copy.splice(from, 1);
  if (moved !== undefined) copy.splice(to, 0, moved);
  return copy;
}
