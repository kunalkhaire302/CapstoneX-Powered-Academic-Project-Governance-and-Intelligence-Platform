/**
 * Safe CSV cell serializer with RFC 4180 quoting and spreadsheet formula-injection protection.
 */
function sanitizeFormulaCell(value) {
  const str = String(value ?? '');
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value) {
  const safe = sanitizeFormulaCell(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

module.exports = { sanitizeFormulaCell, escapeCsvCell, buildCsv };
