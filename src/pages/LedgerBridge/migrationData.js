export const RECORD_TYPES = ['Accounts', 'Customers', 'Invoices']

const REQUIRED_COLUMNS = [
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

function readText(value) {
  return value === null || value === undefined ? '' : String(value).trim()
}

function readInteger(value, label, rowNumber, { allowNegative = false } = {}) {
  if (value === null || value === undefined || value === '') return 0
  const normalized = typeof value === 'string' ? value.trim() : value
  const number = typeof normalized === 'number'
    ? normalized
    : typeof normalized === 'string' && /^-?\d+$/.test(normalized)
      ? Number(normalized)
      : NaN

  if (!Number.isSafeInteger(number) || (!allowNegative && number < 0)) {
    throw new Error(`Row ${rowNumber}: ${label} must be a ${allowNegative ? '' : 'non-negative '}whole number of centavos.`)
  }
  return number
}

export function parseMigrationRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    throw new Error('The Migration Data sheet must contain a header row and data.')
  }

  const headers = rows[0].map((header) => readText(header).toLowerCase())
  const columnIndexes = new Map(headers.map((header, index) => [header, index]))
  const duplicateColumns = REQUIRED_COLUMNS.filter(
    (column) => headers.filter((header) => header === column.toLowerCase()).length > 1,
  )
  if (duplicateColumns.length > 0) {
    throw new Error(`Duplicate required columns: ${duplicateColumns.join(', ')}.`)
  }
  const missingColumns = REQUIRED_COLUMNS.filter((column) => !columnIndexes.has(column.toLowerCase()))
  if (missingColumns.length > 0) {
    throw new Error(`Missing required columns: ${missingColumns.join(', ')}.`)
  }

  const recordsByType = Object.fromEntries(RECORD_TYPES.map((type) => [type, []]))
  const seenIds = new Set()
  const invoiceComponentTotals = {
    grossCents: 0,
    discountCents: 0,
    taxCents: 0,
    feesCents: 0,
    creditsCents: 0,
  }
  let absoluteAmountTotal = 0
  let recordCount = 0

  for (let index = 1; index < rows.length; index += 1) {
    const cells = rows[index]
    if (!Array.isArray(cells) || cells.every((cell) => readText(cell) === '')) continue
    const rowNumber = index + 1
    recordCount += 1
    if (recordCount > 500) throw new Error('The workbook exceeds the 500-row limit.')

    const value = (column) => cells[columnIndexes.get(column.toLowerCase())]
    const typeText = readText(value('Record Type')).toLowerCase()
    const type = RECORD_TYPES.find((candidate) => candidate.toLowerCase() === typeText)
    if (!type) throw new Error(`Row ${rowNumber}: Record Type must be Accounts, Customers, or Invoices.`)

    const id = readText(value('Source ID'))
    const name = readText(value('Name'))
    const code = readText(value('Reference'))
    const category = readText(value('Category'))
    const currency = readText(value('Currency')).toUpperCase()
    if (!id || !code || !category) {
      throw new Error(`Row ${rowNumber}: Source ID, Reference, and Category are required.`)
    }
    if (currency !== 'PHP') {
      throw new Error(`Row ${rowNumber}: Currency must be PHP; all amounts are in centavos.`)
    }
    if (seenIds.has(id)) throw new Error(`Row ${rowNumber}: duplicate Source ID "${id}".`)
    seenIds.add(id)

    const quantity = readInteger(value('Quantity'), 'Quantity', rowNumber)
    const unitPriceCents = readInteger(value('Unit Price (centavos)'), 'Unit Price', rowNumber)
    const discountCents = readInteger(value('Discount (centavos)'), 'Discount', rowNumber)
    const taxCents = readInteger(value('Tax (centavos)'), 'Tax', rowNumber)
    const feesCents = readInteger(value('Fees (centavos)'), 'Fees', rowNumber)
    const creditsCents = readInteger(value('Credits (centavos)'), 'Credits', rowNumber)
    const reportedAmountCents = readInteger(
      value('Reported Amount (centavos)'),
      'Reported Amount',
      rowNumber,
      { allowNegative: true },
    )

    let grossCents = reportedAmountCents
    let amountCents = reportedAmountCents
    if (type === 'Invoices') {
      if (quantity < 1) throw new Error(`Row ${rowNumber}: invoice Quantity must be at least 1.`)
      grossCents = quantity * unitPriceCents
      if (!Number.isSafeInteger(grossCents)) {
        throw new Error(`Row ${rowNumber}: Quantity × Unit Price exceeds the supported amount.`)
      }
      amountCents = grossCents - discountCents + taxCents + feesCents - creditsCents
      if (!Number.isSafeInteger(amountCents)) {
        throw new Error(`Row ${rowNumber}: calculated invoice amount exceeds the supported range.`)
      }
      if (reportedAmountCents !== amountCents) {
        throw new Error(`Row ${rowNumber}: Reported Amount does not match the calculated invoice total.`)
      }
      const invoiceComponents = {
        grossCents,
        discountCents,
        taxCents,
        feesCents,
        creditsCents,
      }
      for (const field of Object.keys(invoiceComponentTotals)) {
        invoiceComponentTotals[field] += invoiceComponents[field]
        if (!Number.isSafeInteger(invoiceComponentTotals[field])) {
          throw new Error(`Row ${rowNumber}: invoice component totals exceed the supported centavo range.`)
        }
      }
    } else if ([quantity, unitPriceCents, discountCents, taxCents, feesCents, creditsCents].some((amount) => amount !== 0)) {
      throw new Error(`Row ${rowNumber}: invoice breakdown values are only valid for Invoices records.`)
    }

    absoluteAmountTotal += Math.abs(amountCents)
    if (!Number.isSafeInteger(absoluteAmountTotal)) {
      throw new Error(`Row ${rowNumber}: total amount exceeds the supported centavo range.`)
    }

    recordsByType[type].push({
      id,
      name,
      code,
      amountCents,
      category,
      subcategory: readText(value('Subcategory')),
      department: readText(value('Department')),
      currency,
      date: readText(value('Date')),
      quantity,
      unitPriceCents,
      grossCents,
      discountCents,
      taxCents,
      feesCents,
      creditsCents,
    })
  }

  if (recordCount === 0) throw new Error('The Migration Data sheet contains no records.')
  const missingTypes = RECORD_TYPES.filter((type) => recordsByType[type].length === 0)
  if (missingTypes.length > 0) {
    throw new Error(`Include at least one record for each type: ${missingTypes.join(', ')}.`)
  }

  return recordsByType
}
