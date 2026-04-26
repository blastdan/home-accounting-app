import { z } from 'zod';
import { AccountType } from '../models/enums';

export const accountSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Name is required').max(100),
  number: z.string().regex(/^\d{4}$/, 'Account number must be 4 digits'),
  group: z.string().min(1, 'Group is required'),
  type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'] as const),
  isActive: z.boolean().default(true),
  shortNumber: z.string().max(10).nullable().default(null),
  description: z.string().max(500).default(''),
});

export type AccountFormValues = z.infer<typeof accountSchema>;

/** Validate that the account number falls within the correct range for its type. */
export function validateAccountNumberRange(number: string, type: AccountType): boolean {
  const n = parseInt(number, 10);
  switch (type) {
    case AccountType.ASSET:      return n >= 1000 && n <= 1999;
    case AccountType.LIABILITY:  return n >= 2000 && n <= 2999;
    case AccountType.EQUITY:     return n >= 3000 && n <= 3999;
    case AccountType.INCOME:     return n >= 4000 && n <= 4999;
    case AccountType.EXPENSE:    return (n >= 5000 && n <= 6999) || (n >= 9000 && n <= 9999);
    default:                     return false;
  }
}

export const postingSchema = z.object({
  accountId: z.string().min(1, 'Account is required'),
  accountName: z.string().min(1),
  accountNumber: z.string().regex(/^\d{4}$/),
  type: z.enum(['DEBIT', 'CREDIT'] as const),
  amountCents: z.number().int().positive('Amount must be greater than zero'),
});

export const journalEntrySchema = z
  .object({
    id: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    description: z.string().min(1, 'Description is required').max(500),
    hash: z.string().nullable().default(null),
    status: z.enum(['PENDING', 'CLEARED', 'RECONCILED', 'void'] as const).default('CLEARED'),
    tags: z.array(z.string()).default([]),
    legs: z.array(postingSchema).min(2, 'At least 2 legs are required'),
  })
  .superRefine((data, ctx) => {
    const debits = data.legs
      .filter((l) => l.type === 'DEBIT')
      .reduce((sum, l) => sum + l.amountCents, 0);
    const credits = data.legs
      .filter((l) => l.type === 'CREDIT')
      .reduce((sum, l) => sum + l.amountCents, 0);
    if (debits !== credits) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['legs'],
        message: `Entry is unbalanced: debits ${debits}¢ ≠ credits ${credits}¢`,
      });
    }
  });

export type JournalEntryFormValues = z.infer<typeof journalEntrySchema>;

export const stagedTransactionSchema = z.object({
  id: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1),
  normalizedDescription: z.string().default(''),
  amountCents: z.number().int().positive(),
  sourceAccountId: z.string().min(1),
  targetAccountId: z.string().min(1),
  status: z.enum(['Ready', 'Needs Review', 'AI Reviewed', 'Closed Account'] as const),
  hash: z.string().min(1),
  importSource: z.enum(['csv', 'chrome-extension'] as const).default('csv'),
});

export type StagedTransaction = z.infer<typeof stagedTransactionSchema>;
