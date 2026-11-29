// Reads and writes CSV text. Written by hand (no library) so the rules are easy to explain:
//  - fields are separated by commas, rows by new lines
//  - a field in "double quotes" may contain commas, new lines and "" (an escaped quote)

class CsvFile {
  // Turns CSV text into an array of rows, each row an array of strings.
  static parse(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const input = String(text).replace(/^\uFEFF/, ''); // Excel adds an invisible byte-order mark (BOM) at the start

    for (let i = 0; i < input.length; i++) {
      const ch = input[i];

      if (inQuotes) {
        if (ch === '"' && input[i + 1] === '"') {
          field += '"'; // "" inside quotes means one quote character
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && input[i + 1] === '\n') i++; // Windows line ending
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    // The last line may not end with a new line
    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    // Ignore completely empty lines
    return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
  }

  // Like parse, but uses the first row as the column names: returns [{ column: value }, ...]
  static parseWithHeader(text) {
    const rows = CsvFile.parse(text);
    if (rows.length === 0) return { header: [], records: [] };
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const records = rows.slice(1).map((cells) => {
      const record = {};
      header.forEach((name, index) => {
        record[name] = (cells[index] || '').trim();
      });
      return record;
    });
    return { header, records };
  }

  // Makes one safe CSV field. Text that starts with = + - @ would be run as a formula when the
  // file is opened in Excel ("CSV injection"), so a quote is put in front of it.
  static escapeField(value) {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
    if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
    return text;
  }

  // columns: [{ key: 'name', label: 'Student name' }, ...]; rows: array of objects
  static stringify(columns, rows) {
    const lines = [columns.map((c) => CsvFile.escapeField(c.label)).join(',')];
    for (const row of rows) {
      lines.push(columns.map((c) => CsvFile.escapeField(row[c.key])).join(','));
    }
    return lines.join('\r\n') + '\r\n';
  }
}

module.exports = CsvFile;
