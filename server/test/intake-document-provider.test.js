const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const assert = require('node:assert/strict')
const PDFDocument = require('pdfkit')
const { createCanvas } = require('@napi-rs/canvas')
const {
  MAX_DOCUMENT_BYTES,
  createLocalDocumentProvider,
} = require('../services/intake/documentProvider')

function createPdf(writeContent) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument()
    const chunks = []
    document.on('data', (chunk) => chunks.push(chunk))
    document.once('error', reject)
    document.once('end', () => resolve(Buffer.concat(chunks)))
    writeContent(document)
    document.end()
  })
}

function createOcrWorkerFactory(data) {
  return async () => ({
    recognize: async () => ({ data }),
    terminate: async () => {},
  })
}

function inflateDocxMetadata(buffer, targetFile, sizeBytes) {
  const inflated = Buffer.from(buffer)
  const endRecord = inflated.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  let offset = inflated.readUInt32LE(endRecord + 16)
  const entryCount = inflated.readUInt16LE(endRecord + 10)
  for (let entry = 0; entry < entryCount; entry += 1) {
    const fileNameLength = inflated.readUInt16LE(offset + 28)
    const extraLength = inflated.readUInt16LE(offset + 30)
    const commentLength = inflated.readUInt16LE(offset + 32)
    const fileName = inflated.toString('utf8', offset + 46, offset + 46 + fileNameLength)
    if (fileName === targetFile) {
      inflated.writeUInt32LE(sizeBytes, offset + 24)
      return inflated
    }
    offset += 46 + fileNameLength + extraLength + commentLength
  }
  throw new Error(`Missing ZIP entry: ${targetFile}`)
}

test('extracts PDF text, fields, and delimited tables with source pages', async () => {
  const buffer = await createPdf((document) => {
    document.text('Invoice')
    document.text('Invoice Number: INV-401')
    document.text('Amount Due: $215.00')
    document.text('Please remit payment within thirty days of receiving this invoice.')
    document.text('Item | Quantity | Amount')
    document.text('Consulting | 1 | $215.00')
  })
  const provider = createLocalDocumentProvider({
    ocrWorkerFactory: createOcrWorkerFactory({ text: '', lines: [] }),
  })

  const result = await provider.extract({ buffer, fileName: '..\\private\\invoice.pdf' })

  assert.equal(result.fileName, 'invoice.pdf')
  assert.equal(result.mediaType, 'application/pdf')
  assert.equal(result.pageCount, 1)
  assert.equal(result.documentType, 'invoice')
  assert.ok(result.fullText.includes('Invoice Number: INV-401'))
  assert.deepEqual(
    result.fields.map(({ label, value, sourcePage }) => ({ label, value, sourcePage })),
    [
      { label: 'Invoice Number', value: 'INV-401', sourcePage: 1 },
      { label: 'Amount Due', value: '$215.00', sourcePage: 1 },
    ],
  )
  assert.deepEqual(result.tables[0], {
    pageNumber: 1,
    headers: ['Item', 'Quantity', 'Amount'],
    rows: [['Consulting', '1', '$215.00']],
    sourceText: 'Item | Quantity | Amount\nConsulting | 1 | $215.00',
  })
})

test('extracts DOCX paragraphs, fields, and tables', async () => {
  const buffer = fs.readFileSync(path.join(__dirname, 'fixtures', 'document-provider-sample.docx'))
  const provider = createLocalDocumentProvider()

  const result = await provider.extract({ buffer, fileName: 'invoice.docx' })

  assert.equal(result.mediaType, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  assert.equal(result.documentType, 'invoice')
  assert.ok(result.fullText.includes('Invoice Number: DOCX-42'))
  assert.equal(result.fields[0].value, 'DOCX-42')
  assert.deepEqual(result.tables[0].headers, ['Item', 'Total'])
  assert.deepEqual(result.tables[0].rows, [['Consulting', '$125.00']])
})

test('uses OCR for images and scanned PDF pages, preserving page confidence', async () => {
  const canvas = createCanvas(640, 180)
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'
  context.font = '30px sans-serif'
  context.fillText('Invoice Number: OCR-17', 20, 70)
  const imageBuffer = canvas.toBuffer('image/png')
  const ocrData = {
    text: 'Invoice Number: OCR-17',
    confidence: 87,
    lines: [{ text: 'Invoice Number: OCR-17', confidence: 91 }],
  }
  const provider = createLocalDocumentProvider({
    ocrWorkerFactory: createOcrWorkerFactory(ocrData),
  })

  const imageResult = await provider.extract({ buffer: imageBuffer, fileName: 'invoice.png' })
  assert.equal(imageResult.pages[0].extractionMode, 'ocr')
  assert.equal(imageResult.pages[0].confidence, 0.87)
  assert.equal(imageResult.fields[0].confidence, 0.91)

  const pdfBuffer = await createPdf((document) => {
    document.image(imageBuffer, 72, 72, { width: 320 })
  })
  const pdfResult = await provider.extract({ buffer: pdfBuffer, fileName: 'scan.pdf' })
  assert.equal(pdfResult.pages[0].extractionMode, 'ocr')
  assert.equal(pdfResult.fields[0].sourcePage, 1)
})

test('rejects invalid, oversized, and over-page-limit documents explicitly', async () => {
  const provider = createLocalDocumentProvider()
  await assert.rejects(
    provider.extract({ buffer: Buffer.alloc(0), fileName: 'empty.pdf' }),
    (error) => error.code === 'empty_file',
  )
  await assert.rejects(
    provider.extract({ buffer: Buffer.from('not a document'), fileName: 'unknown.bin' }),
    (error) => error.code === 'unsupported_file',
  )
  await assert.rejects(
    provider.extract({ buffer: Buffer.alloc(MAX_DOCUMENT_BYTES + 1), fileName: 'large.pdf' }),
    (error) => error.code === 'file_too_large',
  )

  const oversizedPngHeader = Buffer.alloc(24)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(oversizedPngHeader)
  oversizedPngHeader.write('IHDR', 12, 'ascii')
  oversizedPngHeader.writeUInt32BE(5000, 16)
  oversizedPngHeader.writeUInt32BE(5000, 20)
  await assert.rejects(
    provider.extract({ buffer: oversizedPngHeader, fileName: 'large.png' }),
    (error) => error.code === 'image_too_large',
  )

  const manyPages = await createPdf((document) => {
    for (let page = 1; page < 51; page += 1) document.addPage()
  })
  await assert.rejects(
    provider.extract({ buffer: manyPages, fileName: 'many-pages.pdf' }),
    (error) => error.code === 'too_many_pages',
  )
})

test('reports corrupt PDFs and DOCX files as invalid documents', async () => {
  const provider = createLocalDocumentProvider()
  await assert.rejects(
    provider.extract({ buffer: Buffer.from('%PDF corrupt'), fileName: 'broken.pdf' }),
    (error) => error.code === 'invalid_document',
  )
  await assert.rejects(
    provider.extract({ buffer: Buffer.from('PK\\x03\\x04not-a-zip'), fileName: 'broken.docx' }),
    (error) => error.code === 'invalid_document',
  )
})

test('rejects DOCX archives with excessive expanded size before conversion', async () => {
  const validDocx = fs.readFileSync(path.join(__dirname, 'fixtures', 'document-provider-sample.docx'))
  const oversizedDocx = inflateDocxMetadata(
    validDocx,
    'word/document.xml',
    50 * 1024 * 1024 + 1,
  )
  const provider = createLocalDocumentProvider()

  await assert.rejects(
    provider.extract({ buffer: oversizedDocx, fileName: 'oversized.docx' }),
    (error) => error.code === 'document_too_long',
  )
})
