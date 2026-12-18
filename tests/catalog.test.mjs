import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  parseCatalogInput,
  filterAndSortRecords,
  computeSummary,
} from '../src/catalog.js';

const rootDir = process.cwd();

function readInput(relPath) {
  return readFileSync(resolve(rootDir, relPath), 'utf8');
}

describe('SWYNEX Responsive Catalog Validation Suite', () => {
  it('T01: Normal input (practice-data.csv) parses all 24 records with 0 errors and preserves duplicate product_ids', () => {
    const csv = readInput('inputs/practice-data.csv');
    const result = parseCatalogInput(csv, 'csv');

    assert.equal(result.status, 'ok');
    assert.equal(result.totalInputRows, 24);
    assert.equal(result.records.length, 24);
    assert.equal(result.errors.length, 0);
    assert.equal(result.duplicateProductIds.length, 8);
    assert.equal(result.records[0].product_id, 'PRODUCT-001');
    assert.equal(result.records[0].price, 94);
    assert.equal(result.records[4].stock, 0);

    const summary = computeSummary(result.records, result.errors);
    assert.equal(summary.validCount, 24);
    assert.equal(summary.outOfStockCount, 1);
    assert.deepEqual(summary.categories, ['Accessories', 'Electronics', 'Home', 'Office']);
  });

  it('T01b: Normal input (mock-input.json) matches practice-data.csv record-for-record', () => {
    const json = readInput('inputs/mock-input.json');
    const csv = readInput('inputs/practice-data.csv');

    const jsonRes = parseCatalogInput(json, 'json');
    const csvRes = parseCatalogInput(csv, 'csv');

    assert.equal(jsonRes.status, 'ok');
    assert.equal(jsonRes.records.length, 24);
    assert.equal(jsonRes.errors.length, 0);
    const stripRowNum = ({ rowNumber, ...rest }) => rest;
    assert.deepEqual(jsonRes.records.map(stripRowNum), csvRes.records.map(stripRowNum));
  });

  it('T02: Missing or empty input (synthetic-empty.csv & blank string) returns empty status without fabricating records', () => {
    const emptyCsv = readInput('inputs/synthetic-empty.csv');
    const headerOnlyRes = parseCatalogInput(emptyCsv, 'csv');

    assert.equal(headerOnlyRes.status, 'empty');
    assert.equal(headerOnlyRes.records.length, 0);
    assert.equal(headerOnlyRes.errors.length, 1);
    assert.equal(headerOnlyRes.errors[0].code, 'EMPTY_RECORDS');

    const blankRes = parseCatalogInput('   \n  ', 'csv');
    assert.equal(blankRes.status, 'empty');
    assert.equal(blankRes.records.length, 0);
    assert.equal(blankRes.errors[0].code, 'EMPTY_INPUT');
  });

  it('T03: Constraint violation (synthetic-constraint-violation.csv) flags violations without silently replacing missing or invalid values', () => {
    const violationCsv = readInput('inputs/synthetic-constraint-violation.csv');
    const result = parseCatalogInput(violationCsv, 'csv');

    assert.equal(result.status, 'partial');
    assert.equal(result.totalInputRows, 5);
    // Only row 2 (SYNTH-ERR-001) is valid
    assert.equal(result.records.length, 1);
    assert.equal(result.records[0].product_id, 'SYNTH-ERR-001');

    // 4 invalid rows must produce 4 explicit errors
    assert.equal(result.errors.length, 4);
    assert.deepEqual(
      result.errors.map((e) => e.code),
      ['MISSING_VALUE', 'NEGATIVE_PRICE', 'INVALID_STOCK_INTEGER', 'INVALID_PRICE_TYPE'],
    );
    assert.equal(result.errors[0].field, 'name');
    assert.equal(result.errors[1].field, 'price');
    assert.equal(result.errors[2].field, 'stock');
    assert.equal(result.errors[3].field, 'price');
  });

  it('T04: Schema error when CSV is missing required columns', () => {
    const badHeaderCsv = 'id,title,cost\n1,Widget,10\n';
    const result = parseCatalogInput(badHeaderCsv, 'csv');

    assert.equal(result.status, 'error');
    assert.equal(result.records.length, 0);
    assert.equal(result.errors[0].code, 'MISSING_REQUIRED_COLUMNS');
  });

  it('T05: Filter and sort preserve deterministic order and handle out-of-stock filtering', () => {
    const csv = readInput('inputs/practice-data.csv');
    const { records } = parseCatalogInput(csv, 'csv');

    const outOfStock = filterAndSortRecords(records, { stockFilter: 'out-of-stock' });
    assert.equal(outOfStock.length, 1);
    assert.equal(outOfStock[0].product_id, 'PRODUCT-005');

    const electronicsSorted = filterAndSortRecords(records, {
      category: 'Electronics',
      sortBy: 'price-asc',
    });
    assert.equal(electronicsSorted.length, 7);
    assert.ok(electronicsSorted[0].price <= electronicsSorted[1].price);
    assert.equal(electronicsSorted[0].price, 53);
  });
});
