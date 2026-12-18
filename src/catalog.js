/**
 * Pure catalog parsing, validation, filtering, and summary logic.
 * Preserves supplied field names (product_id, name, category, price, stock)
 * and never silently replaces missing or invalid values.
 */

export const REQUIRED_FIELDS = Object.freeze([
  'product_id',
  'name',
  'category',
  'price',
  'stock',
]);

/**
 * Parse a single CSV line respecting RFC-4180 double-quoted fields.
 * @param {string} line
 * @returns {string[]}
 */
export function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  cells.push(current.trim());
  return cells;
}

/**
 * Parse raw CSV text into header + row objects.
 * @param {string} csvText
 * @returns {{ headers: string[], rows: Array<{ rowNumber: number, raw: Record<string, unknown> }>, schemaErrors: Array<object> }}
 */
export function parseCsvText(csvText) {
  const normalized = (csvText ?? '').replace(/^\uFEFF/, '');
  const lines = normalized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      headers: [],
      rows: [],
      schemaErrors: [
        {
          rowNumber: 0,
          field: 'input',
          code: 'EMPTY_INPUT',
          rawValue: '',
          message: 'CSV input is empty (no header and no product records).',
        },
      ],
    };
  }

  const headers = parseCsvLine(lines[0]);
  const missingHeaders = REQUIRED_FIELDS.filter((field) => !headers.includes(field));

  if (missingHeaders.length > 0) {
    return {
      headers,
      rows: [],
      schemaErrors: [
        {
          rowNumber: 1,
          field: 'header',
          code: 'MISSING_REQUIRED_COLUMNS',
          rawValue: headers.join(', '),
          message: `CSV header is missing required column(s): ${missingHeaders.join(', ')}.`,
        },
      ],
    };
  }

  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const raw = {};
    for (let c = 0; c < headers.length; c += 1) {
      raw[headers[c]] = cells[c] ?? '';
    }
    rows.push({ recordIndex: i, rowNumber: i + 1, raw });
  }

  return { headers, rows, schemaErrors: [] };
}

/**
 * Validate a single raw input record without silently replacing missing or invalid values.
 * @param {Record<string, unknown>} raw
 * @param {number} rowNumber
 * @returns {{ valid: boolean, record?: object, errors: Array<object> }}
 */
export function validateRecord(raw, rowNumber, recordIndex = rowNumber) {
  const errors = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      errors: [
        {
          rowNumber,
          field: 'record',
          code: 'INVALID_RECORD_TYPE',
          rawValue: String(raw),
          message: 'Record must be an object with product fields.',
        },
      ],
    };
  }

  const cleanStrings = {};
  for (const field of ['product_id', 'name', 'category']) {
    const val = raw[field];
    if (val === undefined || val === null || String(val).trim() === '') {
      errors.push({
        rowNumber,
        field,
        code: 'MISSING_VALUE',
        rawValue: val === undefined || val === null ? '' : String(val),
        message: `Required field "${field}" is missing or empty.`,
      });
    } else {
      cleanStrings[field] = String(val).trim();
    }
  }

  // Validate price: required, finite number >= 0
  let parsedPrice = null;
  const rawPrice = raw.price;
  if (rawPrice === undefined || rawPrice === null || String(rawPrice).trim() === '') {
    errors.push({
      rowNumber,
      field: 'price',
      code: 'MISSING_VALUE',
      rawValue: rawPrice === undefined || rawPrice === null ? '' : String(rawPrice),
      message: 'Required field "price" is missing or empty.',
    });
  } else {
    const numPrice = typeof rawPrice === 'number' ? rawPrice : Number(String(rawPrice).trim());
    if (!Number.isFinite(numPrice)) {
      errors.push({
        rowNumber,
        field: 'price',
        code: 'INVALID_PRICE_TYPE',
        rawValue: String(rawPrice),
        message: `Field "price" must be a finite number (got "${rawPrice}").`,
      });
    } else if (numPrice < 0) {
      errors.push({
        rowNumber,
        field: 'price',
        code: 'NEGATIVE_PRICE',
        rawValue: String(rawPrice),
        message: `Constraint violation: "price" must be >= 0 (got ${numPrice}).`,
      });
    } else {
      parsedPrice = numPrice;
    }
  }

  // Validate stock: required, non-negative integer
  let parsedStock = null;
  const rawStock = raw.stock;
  if (rawStock === undefined || rawStock === null || String(rawStock).trim() === '') {
    errors.push({
      rowNumber,
      field: 'stock',
      code: 'MISSING_VALUE',
      rawValue: rawStock === undefined || rawStock === null ? '' : String(rawStock),
      message: 'Required field "stock" is missing or empty.',
    });
  } else {
    const numStock = typeof rawStock === 'number' ? rawStock : Number(String(rawStock).trim());
    if (!Number.isFinite(numStock) || !Number.isInteger(numStock)) {
      errors.push({
        rowNumber,
        field: 'stock',
        code: 'INVALID_STOCK_INTEGER',
        rawValue: String(rawStock),
        message: `Constraint violation: "stock" must be an integer (got "${rawStock}").`,
      });
    } else if (numStock < 0) {
      errors.push({
        rowNumber,
        field: 'stock',
        code: 'NEGATIVE_STOCK',
        rawValue: String(rawStock),
        message: `Constraint violation: "stock" must be >= 0 (got ${numStock}).`,
      });
    } else {
      parsedStock = numStock;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    record: {
      recordIndex,
      rowNumber,
      product_id: cleanStrings.product_id,
      name: cleanStrings.name,
      category: cleanStrings.category,
      price: parsedPrice,
      stock: parsedStock,
    },
  };
}

/**
 * Parse and validate catalog input from CSV or JSON text.
 * @param {string} rawText
 * @param {'csv' | 'json'} format
 * @returns {{
 *   status: 'ok' | 'partial' | 'empty' | 'error',
 *   records: Array<object>,
 *   errors: Array<object>,
 *   totalInputRows: number,
 *   duplicateProductIds: string[]
 * }}
 */
export function parseCatalogInput(rawText, format = 'csv') {
  if (rawText === undefined || rawText === null || String(rawText).trim() === '') {
    return {
      status: 'empty',
      records: [],
      errors: [
        {
          rowNumber: 0,
          field: 'input',
          code: 'EMPTY_INPUT',
          rawValue: '',
          message: 'Input is missing or empty.',
        },
      ],
      totalInputRows: 0,
      duplicateProductIds: [],
    };
  }

  let rows = [];

  if (format === 'json') {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      return {
        status: 'error',
        records: [],
        errors: [
          {
            rowNumber: 0,
            field: 'json',
            code: 'JSON_PARSE_ERROR',
            rawValue: '',
            message: `Invalid JSON syntax: ${err.message}`,
          },
        ],
        totalInputRows: 0,
        duplicateProductIds: [],
      };
    }

    if (!Array.isArray(parsed)) {
      return {
        status: 'error',
        records: [],
        errors: [
          {
            rowNumber: 0,
            field: 'json',
            code: 'INVALID_JSON_ROOT',
            rawValue: typeof parsed,
            message: 'JSON input must be an array of product records.',
          },
        ],
        totalInputRows: 0,
        duplicateProductIds: [],
      };
    }

    rows = parsed.map((raw, idx) => ({ recordIndex: idx + 1, rowNumber: idx + 1, raw }));
  } else {
    const csvParsed = parseCsvText(rawText);
    if (csvParsed.schemaErrors.length > 0) {
      const isOnlyEmpty = csvParsed.schemaErrors.every((e) => e.code === 'EMPTY_INPUT');
      return {
        status: isOnlyEmpty ? 'empty' : 'error',
        records: [],
        errors: csvParsed.schemaErrors,
        totalInputRows: 0,
        duplicateProductIds: [],
      };
    }
    rows = csvParsed.rows;
  }

  if (rows.length === 0) {
    return {
      status: 'empty',
      records: [],
      errors: [
        {
          rowNumber: 0,
          field: 'records',
          code: 'EMPTY_RECORDS',
          rawValue: '0',
          message: 'Input contains 0 product records to render.',
        },
      ],
      totalInputRows: 0,
      duplicateProductIds: [],
    };
  }

  const validRecords = [];
  const allErrors = [];
  const idCounts = new Map();

  for (const item of rows) {
    const result = validateRecord(item.raw, item.rowNumber, item.recordIndex);
    if (result.valid) {
      validRecords.push(result.record);
      const id = result.record.product_id;
      idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
    } else {
      allErrors.push(...result.errors);
    }
  }

  const duplicateProductIds = Array.from(idCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([id]) => id);

  let status = 'ok';
  if (validRecords.length === 0 && allErrors.length > 0) {
    status = 'error';
  } else if (validRecords.length > 0 && allErrors.length > 0) {
    status = 'partial';
  }

  return {
    status,
    records: validRecords,
    errors: allErrors,
    totalInputRows: rows.length,
    duplicateProductIds,
  };
}

/**
 * Filter and sort validated records.
 * @param {Array<object>} records
 * @param {{ search?: string, category?: string, stockFilter?: string, sortBy?: string }} options
 * @returns {Array<object>}
 */
export function filterAndSortRecords(records, options = {}) {
  const {
    search = '',
    category = 'all',
    stockFilter = 'all',
    sortBy = 'input-order',
  } = options;

  const query = search.trim().toLowerCase();

  const filtered = records.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }

    if (stockFilter === 'in-stock' && item.stock <= 0) {
      return false;
    }
    if (stockFilter === 'low-stock' && (item.stock < 1 || item.stock > 5)) {
      return false;
    }
    if (stockFilter === 'out-of-stock' && item.stock !== 0) {
      return false;
    }

    if (query) {
      const matchesId = item.product_id.toLowerCase().includes(query);
      const matchesName = item.name.toLowerCase().includes(query);
      const matchesCategory = item.category.toLowerCase().includes(query);
      if (!matchesId && !matchesName && !matchesCategory) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price || a.rowNumber - b.rowNumber);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price || a.rowNumber - b.rowNumber);
      break;
    case 'stock-asc':
      sorted.sort((a, b) => a.stock - b.stock || a.rowNumber - b.rowNumber);
      break;
    case 'stock-desc':
      sorted.sort((a, b) => b.stock - a.stock || a.rowNumber - b.rowNumber);
      break;
    case 'name-asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name) || a.rowNumber - b.rowNumber);
      break;
    case 'input-order':
    default:
      sorted.sort((a, b) => a.rowNumber - b.rowNumber);
      break;
  }

  return sorted;
}

/**
 * Compute summary statistics for the loaded dataset.
 * @param {Array<object>} records
 * @param {Array<object>} errors
 */
export function computeSummary(records, errors = []) {
  const categories = Array.from(new Set(records.map((r) => r.category))).sort();
  const totalStock = records.reduce((sum, r) => sum + r.stock, 0);
  const outOfStockCount = records.filter((r) => r.stock === 0).length;

  return {
    validCount: records.length,
    errorCount: errors.length,
    categoryCount: categories.length,
    categories,
    totalStock,
    outOfStockCount,
  };
}
