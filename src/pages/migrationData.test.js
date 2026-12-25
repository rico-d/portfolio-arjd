import { describe, expect, it } from 'vitest'
import { parseMigrationRows } from './migrationData'

const HEADERS = [
  'Record Type',
  'Source ID',
  'Name',
  'Reference',
  'Category',
  'Subcategory',
  'Department',
  'Currency',
  'Date',
  'Quantity',
  'Unit Price (centavos)',
  'Discount (centavos)',
  'Tax (centavos)',
  'Fees (centavos)',
  'Credits (centavos)',
  'Reported Amount (centavos)',
]

function rowsFor(invoiceTotal = 39900) {
  return [
    HEADERS,
    ['Accounts', 'ACC-1000', 'Cash', '1000', 'Assets', 'Cash', 'Finance', 'PHP', '', 0, 0, 0, 0, 0, 0, -39900],
    ['Customers', 'CUST-101', 'Harbor Foods', 'C-101', 'Customer', 'Retail', 'Sales', 'PHP', '', 0, 0, 0, 0, 0, 0, 0],
    ['Invoices', 'INV-1001-L1', 'Consulting', 'INV-1001', 'Services', 'Consulting', 'Sales', 'PHP', '2026-10-01', 3, 12500, 1500, 3600, 500, 200, invoiceTotal],
  ]
}

describe('parseMigrationRows', () => {
  it('calculates invoice totals in centavos and groups records in dependency order', () => {
    const data = parseMigrationRows(rowsFor())

    expect(Object.keys(data)).toEqual(['Accounts', 'Customers', 'Invoices'])
    expect(data.Invoices[0]).toMatchObject({
      grossCents: 37500,
      discountCents: 1500,
      taxCents: 3600,
      feesCents: 500,
      creditsCents: 200,
      amountCents: 39900,
    })
  })

  it('rejects totals that do not match the line-item breakdown', () => {
    expect(() => parseMigrationRows(rowsFor(40000)))
      .toThrow('Reported Amount does not match the calculated invoice total.')
  })

  it('rejects duplicate IDs and missing record types', () => {
    const duplicate = rowsFor()
    duplicate[2][1] = 'ACC-1000'
    expect(() => parseMigrationRows(duplicate)).toThrow('duplicate Source ID')

    expect(() => parseMigrationRows([HEADERS, ...rowsFor().slice(1, 3)]))
      .toThrow('Include at least one record for each type')
  })

  it('rejects unsafe or fractional amounts', () => {
    const fractional = rowsFor()
    fractional[3][10] = 12500.5
    expect(() => parseMigrationRows(fractional)).toThrow('Unit Price must be a non-negative whole number')
  })

  it('rejects mixed currencies and invoice breakdowns on other record types', () => {
    const mixedCurrency = rowsFor()
    mixedCurrency[3][7] = 'USD'
    expect(() => parseMigrationRows(mixedCurrency)).toThrow('Currency must be PHP')

    const accountBreakdown = rowsFor()
    accountBreakdown[1][9] = 1
    expect(() => parseMigrationRows(accountBreakdown)).toThrow('invoice breakdown values are only valid')
  })
})
