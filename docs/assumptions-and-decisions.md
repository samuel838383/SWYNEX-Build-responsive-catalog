# Initial Work File: Assumptions, Constraints & Decisions

**Project:** Retail Storefront (Simulated) — Build Responsive Catalog  
**Data Classification:** Synthetic / Fictional Practice Data Only  
**Supplied Inputs:** `inputs/practice-data.csv`, `inputs/mock-input.json`, `inputs/data-dictionary.csv`, `inputs/validation-template.csv`

---

## 1. Input Inspection & Schema Assumptions

Based on `inputs/data-dictionary.csv` and inspecting `inputs/practice-data.csv` (24 records, 5 fields) and `inputs/mock-input.json` (24 JSON objects):

| Field | Type / Format | Meaning / Unit (Documented) | Validation Constraint |
| --- | --- | --- | --- |
| `product_id` | Non-empty text | Synthetic identifier; preserved verbatim as text | Required, non-empty string |
| `name` | Non-empty text | Product display name (fictional practice value) | Required, non-empty string |
| `category` | Non-empty text | Product category (fictional practice value: `Office`, `Electronics`, `Accessories`, `Home`) | Required, non-empty string |
| `price` | Finite number | Price in fictional practice currency units (rendered with generic `Units` or `$` label clearly marked synthetic/practice; unit preserved as supplied numeric value) | Required, valid finite number `>= 0` |
| `stock` | Non-negative integer | Stock count in units (fictional practice value) | Required, valid integer `>= 0` |

### Key Observations from Supplied Inputs
1. **Duplicate `product_id` values exist in the supplied 24-record dataset:** `PRODUCT-001` through `PRODUCT-008` each appear 3 times across different categories/prices/stock (e.g., `PRODUCT-001` appears as `Sample C / Office / 94 / 1`, `Sample C / Electronics / 407 / 26`, and `Sample B / Home / 421 / 28`).
   - **Decision:** Do **not** deduplicate or overwrite rows by `product_id`, and do **not** use `product_id` alone as a DOM key. Render all 24 records as distinct catalog cards, keyed internally by row index (`rowNumber`), while preserving and displaying `product_id` verbatim as text.
2. **Zero stock is valid:** Record #5 (`PRODUCT-005`, `Sample B`, `Office`, `price: 151`, `stock: 0`) has `stock = 0`.
   - **Decision:** Treat `stock === 0` as a valid catalog item displayed with an explicit `"Out of stock"` status badge rather than hiding or rejecting it.
3. **No silent replacement of missing or invalid values:** Per the Learning Guide (*"Keep field names and units documented; do not silently replace missing values"*):
   - **Decision:** Any record with a missing required field (`product_id`, `name`, `category`, `price`, `stock`), non-numeric `price`, negative `price`, non-integer `stock`, or negative `stock` is flagged in a **Validation Issues** panel with the exact row number, field name, and constraint violated. Valid records in the same file still render, while invalid records are explicitly surfaced—never silently defaulted to `0`, `"Unknown"`, or `N/A`.
4. **Currency unit ambiguity:** `data-dictionary.csv` defines `price` only as *"Price; fictional practice value"* without an ISO currency code.
   - **Decision:** Display numeric `price` verbatim (e.g., `94` or `$94 (practice unit)`) and explicitly document the unit assumption in the UI footer/dictionary modal and README rather than inventing a real currency conversion.

---

## 2. Architecture & Tooling Decisions

1. **Zero-build Vanilla HTML5 + CSS3 + Modular ES6+ JavaScript:**
   - **Why:** Maximizes reproducibility for reviewers (no bundler version issues, works directly with any static HTTP server or `node --test` for logic verification, and supports local file upload even when opened via `file://`).
2. **Responsive Grid Layout:**
   - **CSS Grid** with explicit breakpoints and fluid sizing:
     - **Mobile (`< 640px`):** 1-column grid, stacked filter/dataset controls.
     - **Tablet (`640px – 1023px`):** 2-column responsive grid.
     - **Desktop (`>= 1024px`):** 3- to 4-column responsive grid (`minmax(250px, 1fr)` capped cleanly up to 4 columns within a `1280px` max-width container).
3. **Original-to-Output Workflow:**
   - Original files remain untouched in `inputs/`.
   - `src/catalog.js` parses CSV/JSON text, validates every row against the documented constraints, and renders product cards + summary metrics + validation diagnostics.
   - `src/app.js` loads `inputs/practice-data.csv` by default over HTTP and offers a built-in dataset selector (`Normal: practice-data.csv`, `Normal: mock-input.json`, `T02: synthetic-empty.csv`, `T03: synthetic-constraint-violation.csv`) plus a **Load Local CSV/JSON File** picker (for `file://` or custom test files).
4. **Automated Validation (`tests/catalog.test.mjs`):**
   - Uses Node's built-in `node:test` and `node:assert` (zero external `npm` dependencies required) so any reviewer with Node.js can reproduce all validation test cases (`T01`, `T02`, `T03`, and edge cases).

---

## 3. Planned Limitations

1. **Simulated Storefront (No Backend / Persistence):** Filtering, sorting, and dataset switching run purely client-side in memory; there is no real checkout, cart persistence, or inventory mutation.
2. **Browser `file://` CORS Restriction:** Browsers block `fetch()` requests to local CSV/JSON files when `index.html` is opened directly via `file://`. A clear on-screen prompt and local file-upload control allow reviewers to load `inputs/practice-data.csv` directly without a server, or run any static HTTP server (`python -m http.server 8080` or `npx serve`).
3. **CSV Parser Scope:** The lightweight CSV parser handles standard RFC-4180 quoted fields and commas, assuming UTF-8 encoding and a single header row matching the 5 documented fields.
4. **Synthetic Practice Data Only:** Product names (`Sample A/B/C`) and identifiers (`PRODUCT-001`..`PRODUCT-008`) are fictional placeholders without real product images; category-themed SVG icons/badges are used instead of external unverified image URLs.
