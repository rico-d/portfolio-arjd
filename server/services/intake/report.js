const PDFDocument = require('pdfkit')

function escapeCsv(value) {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function createCsvReport(analysis) {
  const rows = [
    ['Field', 'Value', 'Original value', 'Confidence', 'Page', 'Source text'],
    ...analysis.fields.map((field) => [
      field.label,
      field.value,
      field.originalValue,
      field.confidence === null || field.confidence === undefined
        ? ''
        : `${Math.round(field.confidence * 100)}%`,
      field.sourcePage ?? '',
      field.sourceText,
    ]),
  ]
  return Buffer.from(rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n'), 'utf8')
}

function createJsonReport(analysis) {
  const {
    publicId,
    fileName,
    mediaType,
    sizeBytes,
    documentType,
    detectedDocumentType,
    documentTypeConfidence,
    pageCount,
    fields,
    tables,
    fullText,
    createdAt,
  } = analysis
  return Buffer.from(JSON.stringify({
    publicId,
    fileName,
    mediaType,
    sizeBytes,
    documentType,
    detectedDocumentType,
    documentTypeConfidence,
    pageCount,
    fields,
    tables,
    fullText,
    createdAt,
  }, null, 2), 'utf8')
}

function createPdfReport(analysis) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ margin: 54 })
    const chunks = []
    document.on('data', (chunk) => chunks.push(chunk))
    document.once('error', reject)
    document.once('end', () => resolve(Buffer.concat(chunks)))

    document.fontSize(20).text('Document Intake Review')
    document.moveDown(0.5)
    document.fontSize(10)
      .text(`File: ${analysis.fileName}`)
      .text(`Type: ${analysis.documentType}`)
      .text(`Pages: ${analysis.pageCount ?? 'Not available'}`)
      .text(`Reviewed: ${new Date(analysis.updatedAt || analysis.createdAt).toLocaleString()}`)
    document.moveDown()
    document.fontSize(14).text('Extracted fields')
    document.moveDown(0.5)

    for (const field of analysis.fields) {
      document.fontSize(10).font('Helvetica-Bold').text(field.label)
      document.font('Helvetica').text(
        field.value === null || field.value === undefined || field.value === ''
          ? 'Missing'
          : String(field.value),
      )
      if (field.originalValue !== null && field.originalValue !== field.value) {
        document.fillColor('#555').text(`Original: ${String(field.originalValue)}`).fillColor('#000')
      }
      const source = field.sourcePage ? `Page ${field.sourcePage}` : 'Page unavailable'
      const confidence = field.confidence === null || field.confidence === undefined
        ? 'Confidence not scored'
        : `${Math.round(field.confidence * 100)}% confidence`
      document.fillColor('#555').text(`${source} · ${confidence}`).fillColor('#000')
      if (field.sourceText) document.fillColor('#555').text(`Evidence: ${field.sourceText}`).fillColor('#000')
      document.moveDown(0.6)
    }

    if (analysis.tables.length > 0) {
      document.addPage().fontSize(14).text('Extracted tables')
      for (const table of analysis.tables) {
        document.moveDown(0.5).fontSize(10)
        document.text(table.headers.join(' | '))
        for (const row of table.rows) document.text(row.join(' | '))
        if (table.pageNumber) document.fillColor('#555').text(`Page ${table.pageNumber}`).fillColor('#000')
      }
    }

    document.end()
  })
}

async function createIntakeExport(analysis, format) {
  if (format === 'json') return { buffer: createJsonReport(analysis), contentType: 'application/json; charset=utf-8' }
  if (format === 'csv') return { buffer: createCsvReport(analysis), contentType: 'text/csv; charset=utf-8' }
  if (format === 'pdf') return { buffer: await createPdfReport(analysis), contentType: 'application/pdf' }
  const error = new Error('Choose a PDF, JSON, or CSV export format.')
  error.status = 400
  throw error
}

module.exports = { createCsvReport, createIntakeExport, createJsonReport, createPdfReport }
