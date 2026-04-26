import { describe, it, expect } from 'vitest';
import { StagingStatusMachine } from './StagingStatusMachine';
import { StagingStatus } from '../models/enums';

describe('StagingStatusMachine', () => {
  describe('transition', () => {
    it('allows Needs Review → Ready', () => {
      expect(StagingStatusMachine.transition(StagingStatus.NEEDS_REVIEW, StagingStatus.READY))
        .toBe(StagingStatus.READY);
    });

    it('allows Needs Review → AI Reviewed', () => {
      expect(StagingStatusMachine.transition(StagingStatus.NEEDS_REVIEW, StagingStatus.AI_REVIEWED))
        .toBe(StagingStatus.AI_REVIEWED);
    });

    it('allows AI Reviewed → Ready', () => {
      expect(StagingStatusMachine.transition(StagingStatus.AI_REVIEWED, StagingStatus.READY))
        .toBe(StagingStatus.READY);
    });

    it('allows Ready → Closed Account', () => {
      expect(StagingStatusMachine.transition(StagingStatus.READY, StagingStatus.CLOSED_ACCOUNT))
        .toBe(StagingStatus.CLOSED_ACCOUNT);
    });

    it('throws for invalid transition Ready → AI Reviewed', () => {
      expect(() =>
        StagingStatusMachine.transition(StagingStatus.READY, StagingStatus.AI_REVIEWED)
      ).toThrow();
    });

    it('throws for any transition from Closed Account (terminal)', () => {
      expect(() =>
        StagingStatusMachine.transition(StagingStatus.CLOSED_ACCOUNT, StagingStatus.READY)
      ).toThrow();
    });
  });

  describe('canTransition', () => {
    it('returns true for valid transition', () => {
      expect(StagingStatusMachine.canTransition(StagingStatus.NEEDS_REVIEW, StagingStatus.READY)).toBe(true);
    });

    it('returns false for invalid transition', () => {
      expect(StagingStatusMachine.canTransition(StagingStatus.READY, StagingStatus.AI_REVIEWED)).toBe(false);
    });

    it('returns false for all transitions from terminal state', () => {
      expect(StagingStatusMachine.canTransition(StagingStatus.CLOSED_ACCOUNT, StagingStatus.READY)).toBe(false);
    });
  });

  describe('allowedTransitions', () => {
    it('returns correct allowed transitions for Needs Review', () => {
      const allowed = StagingStatusMachine.allowedTransitions(StagingStatus.NEEDS_REVIEW);
      expect(allowed).toContain(StagingStatus.READY);
      expect(allowed).toContain(StagingStatus.AI_REVIEWED);
      expect(allowed).toContain(StagingStatus.CLOSED_ACCOUNT);
    });

    it('returns empty array for terminal state', () => {
      expect(StagingStatusMachine.allowedTransitions(StagingStatus.CLOSED_ACCOUNT)).toHaveLength(0);
    });
  });
});
