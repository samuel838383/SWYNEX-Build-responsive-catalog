# SWYNEX Retail Storefront (Simulated) — Build Responsive Catalog

**Track:** Frontend Developer Internship — Curriculum V2 / Task 01  
**Project:** Retail storefront (simulated)  
**Data Notice:** All product data in this repository is **synthetic / fictional practice data**. No real customer records, credentials, API keys, or payment integrations exist.

---

## 1. Overview & Original-to-Output Workflow

This project builds a responsive product catalog storefront from the supplied 24-record practice dataset (`practice-data.csv` and `mock-input.json`) and schema dictionary (`data-dictionary.csv`).

### Original-to-Output Data Flow
1. **Original Supplied Inputs (`inputs/`):**
   - `inputs/practice-data.csv` — Unmodified 24-record, 5-field CSV (`product_id`, `name`, `category`, `price`, `stock`).
   - `inputs/mock-input.json` — Unmodified 24-record JSON equivalent.
   - `inputs/data-dictionary.csv` — Documented field names, examples, and meanings.
   - `inputs/validation-template.csv` — Original validation template.
   - `inputs/synthetic-empty.csv` & `inputs/synthetic-constraint-violation.csv` — Clearly labeled synthetic test fixtures for `T02` and `T03`.
2. **Parsing & Strict Validation (`src/catalog.js`):**
   - Parses CSV (RFC-4180 quoted fields) or JSON arrays.
   - Enforces documented constraints on every record **without silently replacing missing or invalid values**.
   - Preserves all 24 records even when `product_id` repeats (`PRODUCT-001` through `PRODUCT-008` each appear 3 times in `practice-data.csv`).
3. **Responsive Storefront Output (`index.html`, `src/styles.css`, `src/app.js`):**
   - Renders responsive product cards in a CSS Grid layout:
     - **Mobile (`< 640px`):** 1 column
     - **Tablet (`640px – 1023px`):** 2 columns
     - **Desktop (`1024px – 1279px`):** 3 columns
     - **Wide Desktop (`>= 1280px`):** 4 columns
   - Includes search, category filter, stock-status filter (`In stock`, `Low stock`, `Out of stock`), sorting, a toggleable Data Dictionary table, dataset switcher (`T01`, `T01b`, `T02`, `T03`), local `.csv`/`.json` file upload, and a Validation Diagnostics panel.

---

## 2. Tools & Repository Structure

- **Tools Used:** HTML5, CSS3 (CSS Grid, Flexbox, Custom Properties), ES6+ JavaScript Modules, Node.js `v22.22.3` (`node:test` & `node:assert/strict` — zero external `npm` dependencies).
- **Directory Layout:**
  ```text
  SWYNEX/
  ├── index.html                          # Main storefront page
  ├── src/
  │   ├── catalog.js                      # Pure parsing, validation, filtering & sorting
  │   ├── app.js                          # Storefront UI controller & DOM rendering
  │   └── styles.css                      # Responsive grid & card styles
  ├── inputs/
  │   ├── practice-data.csv               # Supplied practice input (24 records)
  │   ├── mock-input.json                 # Supplied JSON input (24 records)
  │   ├── data-dictionary.csv             # Supplied field guide
  │   ├── validation-template.csv         # Supplied validation template
  │   ├── synthetic-empty.csv             # Synthetic fixture for T02
  │   └── synthetic-constraint-violation.csv # Synthetic fixture for T03
  ├── docs/
  │   └── assumptions-and-decisions.md    # Initial work file & decision log
  ├── tests/
  │   └── catalog.test.mjs                # Automated validation suite (6 tests)
  ├── validation/
  │   ├── validation-results.csv          # Completed validation table (T01–T05)
  │   ├── test-run-log.txt                # Exact output from `node --test`
  │   └── screenshots/
  │       ├── t01-catalog-grid.png        # Desktop 4-col catalog grid (T01)
  │       └── t03-constraint-violation.png # Constraint violation diagnostics (T03)
  ├── LINKEDIN_POST.md                    # Draft explanation post
  └── README.md                           # Project documentation
  ```

---

## 3. How to Run & Reproduce

### Option A: Run with a local static server (Recommended)
From the repository root, start any static HTTP server:
```bash
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.
- `T01` (`inputs/practice-data.csv`) loads automatically.
- Use the **Validation / Practice Input Dataset** dropdown (or `?dataset=empty-csv` / `?dataset=violation-csv`) to inspect `T01b`, `T02`, and `T03`.

### Option B: Open `index.html` directly (`file://`)
If you double-click `index.html` without a server, browsers block `fetch()` requests to local CSV/JSON files for security (`CORS`). The page displays a clear notice and provides the **Load Local File (.csv / .json)** button so you can select `inputs/practice-data.csv` (or any test fixture) directly via `FileReader`.

### Run Automated Validation Tests
Requires Node.js (v18+):
```bash
node --test tests/catalog.test.mjs
```

---

## 4. Assumptions, Decisions & Limitations

Detailed rationale is recorded in [`docs/assumptions-and-decisions.md`](docs/assumptions-and-decisions.md). Key points:

- **Duplicate `product_id` values preserved:** `practice-data.csv` contains 24 rows reusing `PRODUCT-001` through `PRODUCT-008` three times each across different categories and prices. Rather than deduplicating or overwriting rows, each record is keyed by its input record index (`Record #1`–`#24`) while displaying `product_id` verbatim as text.
- **Zero stock is valid:** `PRODUCT-005` (`Office`, price `151`, stock `0`) is rendered with an `"Out of stock (0 units)"` badge rather than hidden.
- **No silent replacement:** Missing required fields, negative prices, non-numeric prices, or fractional/negative stock values are rejected from product cards and surfaced in the Validation Diagnostics table with exact row number, field name, rule code, and raw value.
- **Price units:** `data-dictionary.csv` specifies `price` only as *"fictional practice value"*. Prices are displayed verbatim with the label `practice units` rather than inventing an ISO currency conversion.
- **Limitations:** Client-side simulated storefront only (no backend API, cart persistence, or checkout); CSV parser expects UTF-8 with a single header row matching the 5 documented fields; synthetic SVG category icons are used because the supplied dataset has no image URLs.

---

## 5. Validation Summary

All 6 automated tests passed (`node --test tests/catalog.test.mjs` — `6/6 pass`, `0 fail`) and live browser responsive checks confirmed 4-column desktop (`1440x900`), 2-column tablet (`768x1024`), and 1-column mobile (`390x844`) layouts with zero horizontal overflow.

| Test ID | Scenario | Expected | Observed | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| `T01` | Normal input (`practice-data.csv`) | 24 cards, 0 errors, responsive grid | 24 valid cards, 291 total stock, 4/2/1 cols | **PASS** | [test-run-log.txt](validation/test-run-log.txt), [t01-catalog-grid.png](validation/screenshots/t01-catalog-grid.png) |
| `T01b` | Normal JSON (`mock-input.json`) | Exact parity with CSV | 24 records matched CSV record-for-record | **PASS** | [test-run-log.txt](validation/test-run-log.txt) |
| `T02` | Empty input (`synthetic-empty.csv`) | 0 cards, explicit empty warning | `EMPTY_RECORDS` flagged, empty state shown | **PASS** | [test-run-log.txt](validation/test-run-log.txt) |
| `T03` | Constraint violation (`synthetic-constraint-violation.csv`) | Reject invalid rows without silent defaults | 1 valid card (`SYNTH-ERR-001`), 4 violations logged | **PASS** | [test-run-log.txt](validation/test-run-log.txt), [t03-constraint-violation.png](validation/screenshots/t03-constraint-violation.png) |

Full validation log: [`validation/validation-results.csv`](validation/validation-results.csv)
