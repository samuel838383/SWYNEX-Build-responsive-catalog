import {
  parseCatalogInput,
  filterAndSortRecords,
  computeSummary,
} from './catalog.js';

const PRESET_DATASETS = {
  'practice-csv': {
    label: 'T01: practice-data.csv (Supplied 24 records)',
    shortLabel: 'T01: practice-data.csv',
    path: './inputs/practice-data.csv',
    format: 'csv',
    tag: 'Supplied Input',
  },
  'mock-json': {
    label: 'T01b: mock-input.json (Supplied 24 records JSON)',
    shortLabel: 'T01b: mock-input.json',
    path: './inputs/mock-input.json',
    format: 'json',
    tag: 'Supplied Input',
  },
  'empty-csv': {
    label: 'T02: synthetic-empty.csv (Missing/empty input)',
    shortLabel: 'T02: synthetic-empty.csv',
    path: './inputs/synthetic-empty.csv',
    format: 'csv',
    tag: 'Synthetic Fixture',
  },
  'violation-csv': {
    label: 'T03: synthetic-constraint-violation.csv (Constraint violations)',
    shortLabel: 'T03: synthetic-constraint-violation.csv',
    path: './inputs/synthetic-constraint-violation.csv',
    format: 'csv',
    tag: 'Synthetic Fixture',
  },
};

const CATEGORY_META = {
  Office: {
    accentClass: 'cat-office',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>`,
  },
  Electronics: {
    accentClass: 'cat-electronics',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
  },
  Accessories: {
    accentClass: 'cat-accessories',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  },
  Home: {
    accentClass: 'cat-home',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  },
};

const DEFAULT_META = {
  accentClass: 'cat-default',
  icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`,
};

const state = {
  activeSourceLabel: '',
  activeSourceTag: '',
  parsedResult: {
    status: 'empty',
    records: [],
    errors: [],
    totalInputRows: 0,
    duplicateProductIds: [],
  },
  filters: {
    search: '',
    category: 'all',
    stockFilter: 'all',
    sortBy: 'input-order',
  },
  fetchBlockedReason: '',
};

const els = {
  datasetSelect: document.getElementById('dataset-select'),
  fileUpload: document.getElementById('file-upload'),
  searchInput: document.getElementById('search-input'),
  categoryFilter: document.getElementById('category-filter'),
  stockFilter: document.getElementById('stock-filter'),
  sortSelect: document.getElementById('sort-select'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  sourcePill: document.getElementById('active-source-pill'),
  kpiValid: document.getElementById('kpi-valid'),
  kpiStock: document.getElementById('kpi-stock'),
  kpiCategories: document.getElementById('kpi-categories'),
  kpiErrors: document.getElementById('kpi-errors'),
  validationSection: document.getElementById('validation-section'),
  catalogGrid: document.getElementById('catalog-grid'),
  emptyState: document.getElementById('empty-state'),
  resultCountText: document.getElementById('result-count-text'),
  dictionaryToggle: document.getElementById('dictionary-toggle'),
  dictionaryPanel: document.getElementById('dictionary-panel'),
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStockBadge(stock) {
  if (stock === 0) {
    return { label: 'Out of stock (0 units)', className: 'badge-out' };
  }
  if (stock <= 5) {
    return { label: `Low stock (${stock} ${stock === 1 ? 'unit' : 'units'})`, className: 'badge-low' };
  }
  return { label: `In stock (${stock} units)`, className: 'badge-in' };
}

function populateCategoryOptions(categories) {
  const prev = state.filters.category;
  els.categoryFilter.innerHTML = '<option value="all">All categories</option>';
  for (const cat of categories) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    els.categoryFilter.appendChild(opt);
  }
  if (categories.includes(prev)) {
    els.categoryFilter.value = prev;
  } else {
    state.filters.category = 'all';
    els.categoryFilter.value = 'all';
  }
}

function renderValidationPanel(parsed) {
  const { status, errors, totalInputRows, records, duplicateProductIds } = parsed;

  if (state.fetchBlockedReason) {
    els.validationSection.innerHTML = `
      <div class="diag-banner diag-error" role="alert">
        <div class="diag-header">
          <strong>Unable to auto-fetch local file over <code>file://</code></strong>
          <span class="diag-code">BROWSER_CORS_BLOCK</span>
        </div>
        <p>${escapeHtml(state.fetchBlockedReason)}</p>
      </div>
    `;
    return;
  }

  if (status === 'ok') {
    const dupNote =
      duplicateProductIds.length > 0
        ? ` Note: ${duplicateProductIds.length} repeating <code>product_id</code> values (${escapeHtml(
            duplicateProductIds.join(', '),
          )}) are preserved as distinct catalog records keyed by input row.`
        : '';

    els.validationSection.innerHTML = `
      <div class="diag-banner diag-ok" role="status">
        <div class="diag-header">
          <strong>Validation Passed: ${records.length} of ${totalInputRows} records valid</strong>
          <span class="diag-code">0 VIOLATIONS</span>
        </div>
        <p>All required fields (<code>product_id</code>, <code>name</code>, <code>category</code>, <code>price</code>, <code>stock</code>) satisfy documented constraints.${dupNote}</p>
      </div>
    `;
    return;
  }

  const bannerClass = status === 'empty' ? 'diag-warn' : 'diag-error';
  const title =
    status === 'empty'
      ? 'Empty or Missing Input Detected'
      : `Constraint / Schema Violations Detected (${errors.length} issue${errors.length === 1 ? '' : 's'})`;

  const rowsHtml = errors
    .map(
      (err) => `
      <tr>
        <td>${err.rowNumber === 0 ? '—' : `Row ${err.rowNumber}`}</td>
        <td><code>${escapeHtml(err.field)}</code></td>
        <td><code>${escapeHtml(err.code)}</code></td>
        <td><code>${err.rawValue === '' ? '(empty)' : escapeHtml(err.rawValue)}</code></td>
        <td>${escapeHtml(err.message)}</td>
      </tr>
    `,
    )
    .join('');

  els.validationSection.innerHTML = `
    <div class="diag-banner ${bannerClass}" role="alert">
      <div class="diag-header">
        <strong>${title}</strong>
        <span class="diag-code">${records.length} VALID / ${errors.length} FLAGGED</span>
      </div>
      <p>Invalid or missing values are <strong>never silently replaced</strong>. Flagged rows are excluded from product cards and listed below for inspection.</p>
      <div class="diag-table-wrap">
        <table class="diag-table">
          <thead>
            <tr>
              <th>Location</th>
              <th>Field</th>
              <th>Rule Code</th>
              <th>Raw Value</th>
              <th>Diagnostic Detail</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderCatalogCards(visibleRecords) {
  if (visibleRecords.length === 0) {
    els.catalogGrid.innerHTML = '';
    els.emptyState.hidden = false;

    const isSourceEmpty = state.parsedResult.records.length === 0;
    els.emptyState.innerHTML = isSourceEmpty
      ? `
        <div class="empty-card">
          <h3>No Valid Product Records to Display</h3>
          <p>${
            state.fetchBlockedReason
              ? 'Use the <strong>Load Local File</strong> button above to open <code>inputs/practice-data.csv</code>, or start a local HTTP server.'
              : 'The selected input source contains 0 valid records. Review the validation diagnostics above or switch back to <code>T01: practice-data.csv</code>.'
          }</p>
        </div>
      `
      : `
        <div class="empty-card">
          <h3>No Products Match Your Active Filters</h3>
          <p>Try clearing your search query or resetting the category/stock filters.</p>
          <button type="button" class="btn-secondary" id="inline-reset-btn">Reset Filters</button>
        </div>
      `;

    const inlineReset = document.getElementById('inline-reset-btn');
    if (inlineReset) {
      inlineReset.addEventListener('click', resetFilters);
    }
    return;
  }

  els.emptyState.hidden = true;
  els.catalogGrid.innerHTML = visibleRecords
    .map((item) => {
      const meta = CATEGORY_META[item.category] ?? DEFAULT_META;
      const stockInfo = getStockBadge(item.stock);

      return `
        <article class="product-card" data-row="${item.rowNumber}" data-record="${item.recordIndex}" data-product-id="${escapeHtml(item.product_id)}">
          <div class="card-media ${meta.accentClass}">
            <div class="card-media-top">
              <span class="category-chip">${escapeHtml(item.category)}</span>
              <span class="row-chip" title="Input record number">Record #${item.recordIndex}</span>
            </div>
            <div class="card-icon-wrap">
              ${meta.icon}
            </div>
          </div>
          <div class="card-body">
            <div class="card-id-row">
              <span class="product-id-tag">${escapeHtml(item.product_id)}</span>
              <span class="synthetic-tag">Synthetic</span>
            </div>
            <h3 class="product-name">${escapeHtml(item.name)}</h3>
            <div class="price-row">
              <span class="price-value">${escapeHtml(item.price)}</span>
              <span class="price-unit">practice units</span>
            </div>
            <div class="card-footer">
              <span class="stock-badge ${stockInfo.className}">${escapeHtml(stockInfo.label)}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function render() {
  const { parsedResult, filters } = state;
  const summary = computeSummary(parsedResult.records, parsedResult.errors);
  const visibleRecords = filterAndSortRecords(parsedResult.records, filters);

  els.sourcePill.textContent = `${state.activeSourceLabel} (${state.activeSourceTag})`;
  els.kpiValid.textContent = String(summary.validCount);
  els.kpiStock.textContent = String(summary.totalStock);
  els.kpiCategories.textContent = String(summary.categoryCount);
  els.kpiErrors.textContent = String(summary.errorCount);

  els.resultCountText.textContent = `Showing ${visibleRecords.length} of ${parsedResult.records.length} valid record${parsedResult.records.length === 1 ? '' : 's'}`;

  renderValidationPanel(parsedResult);
  renderCatalogCards(visibleRecords);
}

function applyParsedResult(rawText, format, label, tag) {
  state.fetchBlockedReason = '';
  state.activeSourceLabel = label;
  state.activeSourceTag = tag;
  state.parsedResult = parseCatalogInput(rawText, format);

  const summary = computeSummary(state.parsedResult.records, state.parsedResult.errors);
  populateCategoryOptions(summary.categories);
  render();
}

async function loadPresetDataset(presetKey) {
  const preset = PRESET_DATASETS[presetKey];
  if (!preset) return;

  if (els.datasetSelect.value !== presetKey) {
    els.datasetSelect.value = presetKey;
  }

  try {
    const response = await fetch(preset.path, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }
    const text = await response.text();
    applyParsedResult(text, preset.format, preset.shortLabel ?? preset.label, preset.tag);
  } catch (err) {
    state.activeSourceLabel = preset.shortLabel ?? preset.label;
    state.activeSourceTag = preset.tag;
    state.parsedResult = {
      status: 'empty',
      records: [],
      errors: [],
      totalInputRows: 0,
      duplicateProductIds: [],
    };
    const isFileProtocol = window.location.protocol === 'file:';
    state.fetchBlockedReason = isFileProtocol
      ? 'You opened index.html directly over file://, where browser security blocks fetch() of local CSV/JSON files. Click "Load Local File" above to select inputs/practice-data.csv (or any fixture), or run a local server such as: python -m http.server 8080'
      : `Failed to fetch ${preset.path}: ${err.message}`;
    populateCategoryOptions([]);
    render();
  }
}

function resetFilters() {
  state.filters = {
    search: '',
    category: 'all',
    stockFilter: 'all',
    sortBy: 'input-order',
  };
  els.searchInput.value = '';
  els.categoryFilter.value = 'all';
  els.stockFilter.value = 'all';
  els.sortSelect.value = 'input-order';
  render();
}

function bindEvents() {
  els.datasetSelect.addEventListener('change', (e) => {
    loadPresetDataset(e.target.value);
  });

  els.fileUpload.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const format = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
    const reader = new FileReader();
    reader.onload = () => {
      applyParsedResult(String(reader.result ?? ''), format, file.name, 'Local File');
    };
    reader.onerror = () => {
      state.fetchBlockedReason = `Could not read local file "${file.name}".`;
      render();
    };
    reader.readAsText(file);
  });

  els.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    render();
  });

  els.categoryFilter.addEventListener('change', (e) => {
    state.filters.category = e.target.value;
    render();
  });

  els.stockFilter.addEventListener('change', (e) => {
    state.filters.stockFilter = e.target.value;
    render();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.filters.sortBy = e.target.value;
    render();
  });

  els.resetFiltersBtn.addEventListener('click', resetFilters);

  els.dictionaryToggle.addEventListener('click', () => {
    const isHidden = els.dictionaryPanel.hidden;
    els.dictionaryPanel.hidden = !isHidden;
    els.dictionaryToggle.setAttribute('aria-expanded', String(isHidden));
  });
}

bindEvents();
const initialDataset = new URLSearchParams(window.location.search).get('dataset');
loadPresetDataset(PRESET_DATASETS[initialDataset] ? initialDataset : 'practice-csv');
