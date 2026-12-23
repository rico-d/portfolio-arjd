const crypto = require('crypto')
const { extractDocuments, inferSampleId } = require('./extractDocuments')

function hashDocument(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function findDuplicateHashes(documents) {
  const seen = new Map()
  const duplicates = []

  for (const document of documents) {
    const hash = hashDocument(document.buffer)
    const existing = seen.get(hash)
    if (existing) {
      duplicates.push({
        hash,
        fileName: document.fileName,
        duplicateOfFileName: existing.fileName,
      })
    } else {
      seen.set(hash, document)
    }
  }

  return duplicates
}

async function extractPackage({ application, documents }) {
  const extractedDocuments = []

  for (const document of documents) {
    const sampleId = inferSampleId(document.fileName)
    const extracted = await extractDocuments({
      application,
      sampleId,
      sourceFileName: document.fileName,
      sourceDoc: document.documentType,
    })
    extractedDocuments.push({
      fileName: document.fileName,
      documentType: document.documentType,
      extracted,
    })
  }

  const primary = extractedDocuments[0]?.extracted || {}
  return {
    extracted: primary,
    extractedDocuments,
  }
}

module.exports = {
  hashDocument,
  findDuplicateHashes,
  extractPackage,
}
