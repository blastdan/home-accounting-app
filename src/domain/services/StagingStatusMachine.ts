/**
 * StagingStatusMachine — governs all legal Staging Ledger status transitions.
 *
 * Transition table:
 *   Needs Review   → Ready, AI Reviewed, Closed Account
 *   AI Reviewed    → Ready, Closed Account
 *   Ready          → Closed Account
 *   Closed Account → (terminal)
 */
import { StagingStatus } from '../models/enums';

const TRANSITIONS: Record<StagingStatus, StagingStatus[]> = {
  [StagingStatus.NEEDS_REVIEW]: [
    StagingStatus.READY,
    StagingStatus.AI_REVIEWED,
    StagingStatus.CLOSED_ACCOUNT,
  ],
  [StagingStatus.AI_REVIEWED]: [StagingStatus.READY, StagingStatus.CLOSED_ACCOUNT],
  [StagingStatus.READY]: [StagingStatus.CLOSED_ACCOUNT],
  [StagingStatus.CLOSED_ACCOUNT]: [],
};

export const StagingStatusMachine = {
  /**
   * Validate and return the next status. Throws if the transition is not allowed.
   */
  transition(current: StagingStatus, next: StagingStatus): StagingStatus {
    const allowed = TRANSITIONS[current];
    if (allowed === undefined) {
      throw new Error(
        `StagingStatusMachine: unknown status '${current}'.`
      );
    }
    if (!allowed.includes(next)) {
      throw new Error(
        `StagingStatusMachine: invalid transition '${current}' → '${next}'. ` +
          `Allowed: [${allowed.join(', ') || 'none — terminal state'}]`
      );
    }
    return next;
  },

  canTransition(current: StagingStatus, next: StagingStatus): boolean {
    return (TRANSITIONS[current] ?? []).includes(next);
  },

  allowedTransitions(current: StagingStatus): StagingStatus[] {
    return TRANSITIONS[current] ?? [];
  },
};
