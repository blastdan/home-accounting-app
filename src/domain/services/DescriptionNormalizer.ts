/**
 * DescriptionNormalizer — strips bank noise from raw bank descriptions.
 * Zero external dependencies.
 */
export const DescriptionNormalizer = {
  normalize(raw: string): string {
    let s = raw.trim();

    // Strip BOM if present
    if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);

    // Remove date patterns: DD/MM/YYYY, YYYY-MM-DD, MM/DD/YYYY, YYYYMMDD
    s = s.replace(/\b\d{2}[/\-]\d{2}[/\-]\d{2,4}\b/g, '');
    s = s.replace(/\b\d{4}[/\-]\d{2}[/\-]\d{2}\b/g, '');
    s = s.replace(/\b\d{8}\b/g, '');

    // Remove reference/trace/auth numbers
    s = s.replace(/\bREF\s*#?\d+\b/gi, '');
    s = s.replace(/\bTRN\s*#?\d+\b/gi, '');
    s = s.replace(/\bAUTH\s*#?\d+\b/gi, '');
    s = s.replace(/#\d{4,}/g, '');

    // Remove POS terminal IDs
    s = s.replace(/\bPOS\s*\d+\b/gi, '');
    s = s.replace(/\bTERMINAL\s*\d+\b/gi, '');

    // Remove card last-4 patterns
    s = s.replace(/CARD\s*ENDING\s*\d{4}/gi, '');
    s = s.replace(/\*{3,4}\d{4}/g, '');

    // Remove Canadian province/airport codes at end of string
    s = s.replace(/\b(ON|BC|AB|QC|MB|SK|NS|NB|PE|NL|NT|NU|YT|YYZ|YVR|YUL|YYC)\s*$/i, '');

    // Title-case
    s = s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

    // Collapse multiple spaces and trim
    s = s.replace(/\s{2,}/g, ' ').trim();

    return s;
  },
};
