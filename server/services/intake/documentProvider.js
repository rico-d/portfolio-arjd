const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const mammoth = require('mammoth')
const { createWorker } = require('tesseract.js')

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
const MAX_DOCUMENT_PAGES = 50
const MAX_RENDER_DIMENSION = 2400
const MAX_IMAGE_PIXELS = 20_000_000
const MAX_EXTRACTED_TEXT_CHARS = 500_000
const MAX_DOCX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
const MAX_DOCX_ARCHIVE_ENTRIES = 1000
const MIN_TEXT_LENGTH_BEFORE_OCR = 80

const DOCUMENT_TYPES = Object.freeze([
  'invoice',
  'receipt',
  'contract',
  'form',
  'id',
  'payslip',
  'other',
])

const DOCUMENT_TYPE_CUES = Object.freeze({
  invoice: ['invoice', 'amount due', 'invoice number', 'bill to'],
  receipt: ['receipt', 'change due', 'payment received', 'amount paid'],
  contract: ['contract', 'agreement', 'terms and conditions', 'whereas'],
  form: ['form', 'check all that apply', 'please complete', 'signature'],
  id: ['passport', 'driver license', 'identity card', 'date of birth'],
  payslip: ['payslip', 'pay stub', 'pay statement', 'gross pay'],
})

const PDF_ENTRY = path.resolve(__dirname, '../../node_modules/pdfjs-dist/legacy/build/pdf.mjs')
const OCR_CACHE_PATH = path.join(os.tmpdir(), 'portfolio-document-intake-tesseract')
const STANDARD_FONT_DATA_URL = pathToFileURL(
  `${path.resolve(__dirname, '../../node_modules/pdfjs-dist/standard_fonts')}${path.sep}`,
).href

let pdfjsPromise

class DocumentProcessingError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'DocumentProcessingError'
    this.code = code
  }
}

function normalizeFileName(fileName) {
  const normalized = String(fileName || 'document').replace(/\\/g, '/').split('/').pop()
  return normalized.replace(/[\u0000-\u001f]/g, '').slice(0, 255) || 'document'
}

function detectDocumentFormat(buffer, fileName) {
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') return 'pdf'
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'png'
  }
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg'
  if (fileName.toLowerCase().endsWith('.docx')
    && buffer.subarray(0, 2).equals(Buffer.from([0x50, 0x4b]))) {
    return 'docx'
  }
  throw new DocumentProcessingError('unsupported_file', 'Choose a PDF, PNG, JPG, or DOCX document.')
}

function validateInput(buffer, fileName) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new DocumentProcessingError('empty_file', 'The document is empty or unreadable.')
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new DocumentProcessingError('file_too_large', 'The document exceeds the 5 MB limit.')
  }
  return detectDocumentFormat(buffer, fileName)
}

function normalizeOcrLines(data) {
  const lines = Array.isArray(data.lines)
    ? data.lines
      .map((line) => ({
        text: String(line.text || '').trim(),
        confidence: line.confidence !== null
          && line.confidence !== undefined
          && Number.isFinite(Number(line.confidence))
          ? Math.max(0, Math.min(1, Number(line.confidence) / 100))
          : null,
      }))
      .filter((line) => line.text)
    : []

  if (lines.length > 0) return lines
  return String(data.text || '')
    .split(/\r?\n/)
    .map((text) => ({ text: text.trim(), confidence: null }))
    .filter((line) => line.text)
}

function readImageDimensions(buffer, format) {
  if (format === 'png' && buffer.length >= 24 && buffer.subarray(12, 16).toString('ascii') === 'IHDR') {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    }
  }

  if (format !== 'jpeg') return null

  let offset = 2
  while (offset + 4 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1
      continue
    }

    while (buffer[offset] === 0xff) offset += 1
    const marker = buffer[offset]
    offset += 1
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (offset + 2 > buffer.length) break

    const segmentLength = buffer.readUInt16BE(offset)
    if (segmentLength < 2 || offset + segmentLength > buffer.length) break
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (segmentLength < 7) break
      return {
        height: buffer.readUInt16BE(offset + 3),
        width: buffer.readUInt16BE(offset + 5),
      }
    }
    offset += segmentLength
  }

  return null
}

function validateDocxArchive(buffer) {
  const minimumOffset = Math.max(0, buffer.length - 22 - 0xffff)
  let endRecordOffset = -1
  for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      endRecordOffset = offset
      break
    }
  }
  if (endRecordOffset < 0 || endRecordOffset + 22 > buffer.length) {
    throw new DocumentProcessingError('invalid_document', 'The DOCX document is corrupt or unreadable.')
  }

  const entryCount = buffer.readUInt16LE(endRecordOffset + 10)
  const directorySize = buffer.readUInt32LE(endRecordOffset + 12)
  const directoryOffset = buffer.readUInt32LE(endRecordOffset + 16)
  const directoryEnd = directoryOffset + directorySize
  if (
    entryCount > MAX_DOCX_ARCHIVE_ENTRIES
    || directoryEnd > endRecordOffset
    || directoryOffset > buffer.length
  ) {
    throw new DocumentProcessingError('invalid_document', 'The DOCX document is corrupt or unreadable.')
  }

  let totalUncompressedBytes = 0
  let offset = directoryOffset
  for (let entry = 0; entry < entryCount; entry += 1) {
    if (offset + 46 > directoryEnd || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new DocumentProcessingError('invalid_document', 'The DOCX document is corrupt or unreadable.')
    }
    const flags = buffer.readUInt16LE(offset + 8)
    if (flags & 1) {
      throw new DocumentProcessingError('encrypted_document', 'Encrypted DOCX documents are not supported.')
    }

    const uncompressedSize = buffer.readUInt32LE(offset + 24)
    const fileNameLength = buffer.readUInt16LE(offset + 28)
    const extraLength = buffer.readUInt16LE(offset + 30)
    const commentLength = buffer.readUInt16LE(offset + 32)
    const nextOffset = offset + 46 + fileNameLength + extraLength + commentLength
    if (nextOffset > directoryEnd || uncompressedSize === 0xffffffff) {
      throw new DocumentProcessingError('document_too_long', 'The DOCX archive exceeds the supported size.')
    }

    totalUncompressedBytes += uncompressedSize
    if (totalUncompressedBytes > MAX_DOCX_UNCOMPRESSED_BYTES) {
      throw new DocumentProcessingError('document_too_long', 'The DOCX archive exceeds the 50 MB expanded-size limit.')
    }
    offset = nextOffset
  }
}

function pdfItemsToLines(items) {
  const lines = []

  for (const item of items) {
    const text = typeof item.str === 'string' ? item.str.trim() : ''
    if (!text) continue

    const y = Number(item.transform?.[5])
    const x = Number(item.transform?.[4])
    const width = Number(item.width) || 0
    const current = lines[lines.length - 1]

    if (current && Number.isFinite(y) && Number.isFinite(current.y) && Math.abs(current.y - y) < 2) {
      const gap = Number.isFinite(x) && Number.isFinite(current.endX) ? x - current.endX : 0
      current.text += `${gap > 16 ? '\t' : ' '}${text}`
      current.endX = Number.isFinite(x) ? x + width : current.endX
    } else {
      lines.push({
        text,
        y,
        endX: Number.isFinite(x) ? x + width : null,
        confidence: null,
      })
    }
  }

  return lines
}

function splitTableRow(line) {
  const source = String(line || '').trim()
  const cells = source.includes('|')
    ? source.split('|').map((cell) => cell.trim())
    : source.includes('\t')
      ? source.split('\t').map((cell) => cell.trim())
      : /\s{2,}/.test(source)
        ? source.split(/\s{2,}/).map((cell) => cell.trim())
        : []
  return cells.length > 1 && cells.every(Boolean) ? cells : null
}

function extractDelimitedTables(pages) {
  const tables = []

  for (const page of pages) {
    let rows = []
    const flush = () => {
      if (rows.length > 1) {
        tables.push({
          pageNumber: page.pageNumber,
          headers: rows[0].cells,
          rows: rows.slice(1).map((row) => row.cells),
          sourceText: rows.map((row) => row.sourceText).join('\n'),
        })
      }
      rows = []
    }

    for (const line of page.lines) {
      const cells = splitTableRow(line.text)
      if (!cells) {
        flush()
        continue
      }
      if (rows.length > 0 && rows[0].cells.length !== cells.length) flush()
      rows.push({ cells, sourceText: line.text })
    }
    flush()
  }

  return tables
}

function decodeHtmlText(value) {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCodePoint(parseInt(code, 16)))
}

function htmlFragmentToText(html) {
  return decodeHtmlText(
    String(html)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|h[1-6]|li|tr|table|ul|ol)>/gi, '\n')
      .replace(/<[^>]*>/g, ' '),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function extractHtmlTables(html) {
  const tables = []
  const tableMatches = String(html).matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)

  for (const tableMatch of tableMatches) {
    const rows = []
    const rowMatches = tableMatch[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)
    for (const rowMatch of rowMatches) {
      const cellMatches = rowMatch[1].matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)
      const cells = Array.from(cellMatches, (cellMatch) => htmlFragmentToText(cellMatch[1]))
      if (cells.length > 0) rows.push(cells)
    }
    if (rows.length > 0) {
      tables.push({
        pageNumber: null,
        headers: rows[0],
        rows: rows.slice(1),
        sourceText: rows.map((row) => row.join(' | ')).join('\n'),
      })
    }
  }

  return tables
}

function extractKeyValueFields(pages) {
  const fields = []
  const fieldPattern = /^\s*([^:=]{1,80}?)\s*[:=]\s*(\S.*)$/u

  for (const page of pages) {
    for (const line of page.lines) {
      const match = line.text.match(fieldPattern)
      if (!match) continue
      fields.push({
        label: match[1].trim(),
        value: match[2].trim(),
        confidence: line.confidence,
        sourcePage: page.pageNumber,
        sourceText: line.text,
      })
    }
  }

  return fields
}

function detectDocumentType(text) {
  const normalized = String(text || '').toLowerCase()
  let detectedType = 'other'
  let detectedCount = 0

  for (const [type, cues] of Object.entries(DOCUMENT_TYPE_CUES)) {
    const matches = cues.filter((cue) => normalized.includes(cue)).length
    if (matches > detectedCount) {
      detectedType = type
      detectedCount = matches
    }
  }

  return {
    type: detectedType,
    confidence: detectedCount === 0 ? null : Math.min(1, detectedCount / 2),
  }
}

function buildDocumentResult({ buffer, fileName, mediaType, pages, tables = [] }) {
  const fullText = pages.map((page) => page.text).filter(Boolean).join('\n\n')
  if (fullText.length > MAX_EXTRACTED_TEXT_CHARS) {
    throw new DocumentProcessingError('document_too_long', 'The document contains too much extractable text.')
  }
  const documentType = detectDocumentType(fullText)
  return {
    fileName,
    mediaType,
    sizeBytes: buffer.length,
    pageCount: pages.length || null,
    documentType: documentType.type,
    documentTypeConfidence: documentType.confidence,
    pages,
    fullText,
    fields: extractKeyValueFields(pages),
    tables: [...extractDelimitedTables(pages), ...tables],
  }
}

async function defaultOcrWorkerFactory() {
  fs.mkdirSync(OCR_CACHE_PATH, { recursive: true })
  return createWorker('eng', 1, { logger: () => {}, cachePath: OCR_CACHE_PATH })
}

async function runOcr(worker, imageBuffer) {
  const { data } = await worker.recognize(imageBuffer)
  const lines = normalizeOcrLines(data || {})
  const confidenceValue = data?.confidence
  return {
    lines,
    text: lines.map((line) => line.text).join('\n'),
    confidence: confidenceValue !== null
      && confidenceValue !== undefined
      && Number.isFinite(Number(confidenceValue))
      ? Math.max(0, Math.min(1, Number(confidenceValue) / 100))
      : null,
  }
}

async function loadPdfJs() {
  if (!pdfjsPromise) pdfjsPromise = import(pathToFileURL(PDF_ENTRY).href)
  return pdfjsPromise
}

async function renderPdfPage(page) {
  const baseViewport = page.getViewport({ scale: 1 })
  const scale = Math.min(1.5, MAX_RENDER_DIMENSION / Math.max(baseViewport.width, baseViewport.height))
  const viewport = page.getViewport({ scale })
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: context, viewport }).promise
  return canvas.toBuffer('image/png')
}

async function extractPdf({ buffer, fileName, ocrWorkerFactory }) {
  const pdfjs = await loadPdfJs()
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    standardFontDataUrl: STANDARD_FONT_DATA_URL,
    useSystemFonts: true,
    isEvalSupported: false,
  })
  let worker

  try {
    const document = await task.promise
    if (document.numPages > MAX_DOCUMENT_PAGES) {
      throw new DocumentProcessingError(
        'too_many_pages',
        `The document exceeds the ${MAX_DOCUMENT_PAGES}-page limit.`,
      )
    }

    const pages = []
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const textItems = await page.getTextContent()
      let lines = pdfItemsToLines(textItems.items)
      let text = lines.map((line) => line.text).join('\n')
      let extractionMode = 'text'
      let confidence = null

      if (text.trim().length < MIN_TEXT_LENGTH_BEFORE_OCR) {
        let ocr
        try {
          worker ||= await ocrWorkerFactory()
          const imageBuffer = await renderPdfPage(page)
          ocr = await runOcr(worker, imageBuffer)
        } catch {
          throw new DocumentProcessingError('ocr_failed', 'Unable to read text from a scanned PDF page.')
        }
        if (ocr.text.length > text.trim().length) {
          lines = ocr.lines
          text = ocr.text
          extractionMode = 'ocr'
          confidence = ocr.confidence
        }
      }

      pages.push({ pageNumber, text: text.trim(), lines, extractionMode, confidence })
      page.cleanup()
      if (pages.reduce((length, current) => length + current.text.length, 0) > MAX_EXTRACTED_TEXT_CHARS) {
        throw new DocumentProcessingError('document_too_long', 'The document contains too much extractable text.')
      }
    }

    return buildDocumentResult({
      buffer,
      fileName,
      mediaType: 'application/pdf',
      pages,
    })
  } catch (error) {
    if (error instanceof DocumentProcessingError) throw error
    if (error?.name === 'PasswordException') {
      throw new DocumentProcessingError('encrypted_document', 'Encrypted PDFs are not supported.')
    }
    throw new DocumentProcessingError('invalid_document', 'The PDF is corrupt, encrypted, or unreadable.')
  } finally {
    if (worker) await worker.terminate()
    await task.destroy()
  }
}

async function extractImage({ buffer, fileName, mediaType, ocrWorkerFactory }) {
  let worker
  try {
    const dimensions = readImageDimensions(buffer, mediaType === 'image/png' ? 'png' : 'jpeg')
    if (dimensions && dimensions.width * dimensions.height > MAX_IMAGE_PIXELS) {
      throw new DocumentProcessingError('image_too_large', 'The image exceeds the 20-megapixel limit.')
    }

    let image
    try {
      image = await loadImage(buffer)
    } catch {
      throw new DocumentProcessingError('invalid_document', 'The image is corrupt or unreadable.')
    }
    if (image.width * image.height > MAX_IMAGE_PIXELS) {
      throw new DocumentProcessingError('image_too_large', 'The image exceeds the 20-megapixel limit.')
    }
    worker = await ocrWorkerFactory()
    const ocr = await runOcr(worker, buffer)
    return buildDocumentResult({
      buffer,
      fileName,
      mediaType,
      pages: [{
        pageNumber: 1,
        text: ocr.text,
        lines: ocr.lines,
        extractionMode: 'ocr',
        confidence: ocr.confidence,
      }],
    })
  } catch (error) {
    if (error instanceof DocumentProcessingError) throw error
    throw new DocumentProcessingError('ocr_failed', 'Unable to read text from the image.')
  } finally {
    if (worker) await worker.terminate()
  }
}

async function extractDocx({ buffer, fileName }) {
  try {
    validateDocxArchive(buffer)
    const result = await mammoth.convertToHtml({ buffer })
    const text = htmlFragmentToText(result.value)
    if (text.length > 500000) {
      throw new DocumentProcessingError('document_too_long', 'The DOCX document contains too much text.')
    }

    const lines = text.split(/\r?\n/).map((line) => ({
      text: line.trim(),
      confidence: null,
    })).filter((line) => line.text)

    return buildDocumentResult({
      buffer,
      fileName,
      mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      pages: [{ pageNumber: null, text, lines, extractionMode: 'text', confidence: null }],
      tables: extractHtmlTables(result.value),
    })
  } catch (error) {
    if (error instanceof DocumentProcessingError) throw error
    throw new DocumentProcessingError('invalid_document', 'The DOCX document is corrupt or unreadable.')
  }
}

function createLocalDocumentProvider({ ocrWorkerFactory = defaultOcrWorkerFactory } = {}) {
  return {
    async extract({ buffer, fileName }) {
      const normalizedFileName = normalizeFileName(fileName)
      const format = validateInput(buffer, normalizedFileName)

      if (format === 'pdf') {
        return extractPdf({ buffer, fileName: normalizedFileName, ocrWorkerFactory })
      }
      if (format === 'png') {
        return extractImage({
          buffer,
          fileName: normalizedFileName,
          mediaType: 'image/png',
          ocrWorkerFactory,
        })
      }
      if (format === 'jpeg') {
        return extractImage({
          buffer,
          fileName: normalizedFileName,
          mediaType: 'image/jpeg',
          ocrWorkerFactory,
        })
      }
      return extractDocx({ buffer, fileName: normalizedFileName })
    },
  }
}

module.exports = {
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENT_PAGES,
  DocumentProcessingError,
  createLocalDocumentProvider,
  detectDocumentType,
}
