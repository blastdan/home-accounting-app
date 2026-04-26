/**
 * Domain enums — the core vocabulary of the accounting system.
 * Zero external dependencies.
 */

export const AccountType = {
  ASSET: 'ASSET',
  LIABILITY: 'LIABILITY',
  EQUITY: 'EQUITY',
  INCOME: 'INCOME',
  EXPENSE: 'EXPENSE',
} as const;

export type AccountType = (typeof AccountType)[keyof typeof AccountType];

export const NormalBalance = {
  ASSET: 'DEBIT',
  LIABILITY: 'CREDIT',
  EQUITY: 'CREDIT',
  INCOME: 'CREDIT',
  EXPENSE: 'DEBIT',
} as const;

export const PostingType = {
  DEBIT: 'DEBIT',
  CREDIT: 'CREDIT',
} as const;

export type PostingType = (typeof PostingType)[keyof typeof PostingType];

export const ReconciliationStatus = {
  PENDING: 'PENDING',
  CLEARED: 'CLEARED',
  RECONCILED: 'RECONCILED',
  VOID: 'void',
} as const;

export type ReconciliationStatus = (typeof ReconciliationStatus)[keyof typeof ReconciliationStatus];

export const StagingStatus = {
  READY: 'Ready',
  NEEDS_REVIEW: 'Needs Review',
  AI_REVIEWED: 'AI Reviewed',
  CLOSED_ACCOUNT: 'Closed Account',
} as const;

export type StagingStatus = (typeof StagingStatus)[keyof typeof StagingStatus];

export const BillFrequency = {
  WEEKLY: 'Weekly',
  BI_WEEKLY: 'Bi-Weekly',
  MONTHLY: 'Monthly',
  BI_MONTHLY: 'Bi-Monthly',
  QUARTERLY: 'Quarterly',
  SEMI_ANNUALLY: 'Semi-Annually',
  YEARLY: 'Yearly',
  ONE_TIME: 'One-Time',
} as const;

export type BillFrequency = (typeof BillFrequency)[keyof typeof BillFrequency];

export const BillStatus = {
  UPCOMING: 'Upcoming',
  DUE_SOON: 'Due Soon',
  OVERDUE: 'Overdue',
  PAID: 'Paid',
  SKIPPED: 'Skipped',
  ESTIMATED: 'Estimated',
} as const;

export type BillStatus = (typeof BillStatus)[keyof typeof BillStatus];

export const ReportType = {
  TRIAL_BALANCE: 'trial_balance',
  INCOME_STATEMENT: 'income_statement',
  BALANCE_SHEET: 'balance_sheet',
} as const;

export type ReportType = (typeof ReportType)[keyof typeof ReportType];

/** System-reserved uncategorized accounts. */
export const UncategorizedAccount = {
  EXPENSE: 'EXPENSE_UNCATEGORIZED',
  INCOME: 'INCOME_UNCATEGORIZED',
} as const;

export const SYSTEM_ACCOUNT_NUMBERS = ['9000', '9010'] as const;
