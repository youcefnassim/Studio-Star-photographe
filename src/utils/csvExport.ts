/**
 * Utilitaire d'export CSV sécurisé (UTF-8 avec BOM pour Excel + protection CSV/Formula Injection).
 */

function sanitizeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let text = String(raw).replace(/\r\n|\r|\n/g, ' ');
  // Prévenir l'injection de formules Excel/LibreOffice (=, +, -, @, tab)
  if (/^[=+\-@\t]/.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function downloadCsvFile(params: {
  filename: string;
  headers: string[];
  rows: Array<Array<unknown>>;
}): void {
  const lines = [
    params.headers.map(sanitizeCsvCell).join(';'),
    ...params.rows.map((row) => row.map(sanitizeCsvCell).join(';')),
  ];

  // BOM UTF-8 pour affichage correct des accents et de l'arabe dans Microsoft Excel
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = params.filename.endsWith('.csv')
    ? params.filename
    : `${params.filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

