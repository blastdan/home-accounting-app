# Spec 10: CSV Import

## Overview

Bank CSV import is the primary method for importing transactions from financial institutions that provide CSV export from online banking. Each bank has a different CSV format; the system uses an adapter pattern to normalize all formats into a common `RawTransaction` structure before staging.

---

## Supported Banks

| Bank | Adapter | Notes |
|---|---|---|
| RBC Royal Bank | `RbcCsvAdapter` | Most common format; also used by Chrome extension |
| BMO Bank of Montreal | `BmoCsvAdapter` | Phase 2 (after launch) |
| Generic | `GenericCsvAdapter` | User maps columns manually |

The adapter registry is extensible. Adding a new bank requires implementing `BankCsvAdapter` and registering it in `CsvAdapterRegistry`.

---

## `BankCsvAdapter` Interface

```typescript
interface RawTransaction {
  date: string;              // YYYY-MM-DD (normalized from bank format)
  description: string;       // Raw bank description (verbatim)
  amountCents: number;       // Positive integer; direction determined by debitCreditSign
  debitCreditSign: "debit" | "credit";  // Relative to the account
  sourceAccountShortNumber: string | null;  // last-4 digits if detectable from filename or header
}

interface BankCsvAdapter {
  bankName: string;
  parse(csvText: string, fileName: string): Result<RawTransaction[], ParseError[]>;
}
```

The `parse()` method returns either success with an array of raw transactions or failure with an array of per-row errors.

---

## RBC CSV Format

RBC's CSV export has the following structure:

```csv
Account Type,Account Number,Transaction Date,Cheque Number,Description 1,Description 2,CAD$,USD$
Chequing,05750,03/15/2026,,TIM HORTONS #4921,POS PURCHASE,,–5.75
Chequing,05750,03/14/2026,,E-TRANSFER FROM J DOE,,+250.00,
```

**Parsing rules:**
- `Account Number` → extract last 4 digits → `sourceAccountShortNumber`
- `Transaction Date` → parse as `MM/DD/YYYY` → convert to `YYYY-MM-DD`
- `Description 1` + `Description 2` → concatenate with space (if Description 2 is non-empty) → `description`
- `CAD$` column → parse amount; strip `$`, commas, `–`/`+` signs
  - Negative values (expenses): `debitCreditSign = "debit"`, `amountCents = abs(value) * 100`
  - Positive values (income/deposits): `debitCreditSign = "credit"`, `amountCents = value * 100`
- Skip header row and any row where `CAD$` is empty/zero

**Known quirks:**
- RBC uses an em-dash (`–`) not a hyphen (`-`) for negative amounts
- The CSV may start with a BOM (`\uFEFF`) character — strip before parsing
- Amounts may use commas as thousands separators: `"1,234.56"` → parse as `1234.56`

---

## Import Use Case

`importCsvUseCase(file: File, bankName: string, userId: string): ImportResult`

```typescript
interface ImportResult {
  totalRows: number;
  imported: number;
  duplicatesSkipped: number;
  errors: ImportRowError[];
}

interface ImportRowError {
  rowNumber: number;
  rawData: Record<string, string>;
  error: string;
}
```

### Algorithm

1. Read file as text (UTF-8; strip BOM)
2. Call Papaparse: `Papa.parse(text, { header: true, skipEmptyLines: true })`
3. Pass the parsed rows to the bank adapter's `parse()` method
4. For each successfully parsed `RawTransaction`:
   a. Run `DescriptionNormalizer.normalize(description)` → `normalizedDescription`
   b. Compute deduplication hash: `SHA-256("{date}|{normalizedDescription}|{amountCents}|{sourceAccountId}")`
   c. Check hash against `stagedTransactions` (query `where("hash", "==", hash)`) AND `journalEntries` (query `where("hash", "==", hash)`)
   d. If hash found: increment `duplicatesSkipped`; skip
   e. Run `CategorizationPolicy.categorize()` → `{ targetAccountId, ruleId, confidence }`
   f. Determine `status`:
      - `confidence === 1.0`: `"Ready"`
      - `confidence >= 0.85`: `"AI Reviewed"`
      - otherwise: `"Needs Review"`
   g. Resolve `sourceAccountId` by matching `sourceAccountShortNumber` against `accounts` where `shortNumber` matches; if no match: set `sourceAccountId` to a configurable default bank account
   h. Construct `StagedTransaction` object
5. Batch-write all valid `StagedTransaction` objects to Firestore (max 500 per batch)
6. Return `ImportResult`

---

## Hash Computation

```typescript
import { createHash } from 'crypto'; // Node.js crypto; use SubtleCrypto in browser

function computeImportHash(
  date: string,           // "YYYY-MM-DD"
  normalizedDescription: string,
  amountCents: number,
  sourceAccountId: string
): string {
  const input = `${date}|${normalizedDescription}|${amountCents}|${sourceAccountId}`;
  return createHash('sha256').update(input).digest('hex');
}
```

In the browser (Vite SPA), use `window.crypto.subtle.digest()` (async):

```typescript
async function computeImportHash(...): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${date}|${normalizedDescription}|${amountCents}|${sourceAccountId}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}
```

---

## CSV Import UI

### Import Modal (accessible from Staging Ledger)

**Step 1: Select Bank**
- Bank selector (RBC, BMO, Generic)
- Help text: "Export your transactions from online banking as a CSV file"

**Step 2: Upload File**
- Drop zone: drag-and-drop or click to browse
- Accepts: `.csv` files only
- File name displayed on selection
- "Clear" button to reset

**Step 3: Preview**
- Shows first 5 rows in a table (parsed; formatted)
- Shows: Date, Description, Amount, Direction
- "Detected account: Chequing RBC (ending 5750)" — from `sourceAccountShortNumber`
- Warning if account cannot be auto-matched: "Could not detect account — will use your default bank account"

**Step 4: Import**
- "Import X transactions" button (X = total parsed rows minus duplicates detected in preview)
- Progress bar during processing
- Result summary:
  - ✓ X transactions imported
  - ↷ Y duplicates skipped
  - ⚠ Z rows had errors (expandable list)

### Error Detail

Each row error shows:
- Row number in the original file
- The raw CSV row data
- The specific error message (e.g. "Invalid date format: '2026/15/03'", "Amount could not be parsed: 'N/A'")

---

## Processed Files Deduplication

To prevent re-importing the same CSV file twice, a `processedFiles` sub-collection tracks file fingerprints:

```typescript
/users/{userId}/processedFiles/{fileId}
{
  fileName: string,
  fileHash: string,          // SHA-256 of file content
  processedAt: Timestamp,
  rowsImported: number
}
```

Before parsing, compute the file content hash. If a matching `fileHash` exists in `processedFiles`, show a warning: "This file appears to have been imported before (on {date}). Import anyway?" The user can override.
