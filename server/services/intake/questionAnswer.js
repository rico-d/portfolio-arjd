const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'does', 'for', 'from', 'how', 'i',
  'in', 'is', 'it', 'me', 'of', 'on', 'or', 'please', 'show', 'tell', 'the', 'this',
  'to', 'what', 'when', 'where', 'which', 'who', 'why', 'with',
])

function answerQuestion({ pages, fullText, question }) {
  const terms = [...new Set(
    question.toLowerCase().match(/[a-z0-9]+/g) || [],
  )].filter((term) => term.length > 1 && !STOP_WORDS.has(term))

  if (terms.length === 0) {
    return { answer: 'Not found in the document.', citation: null }
  }

  const sourceLines = pages.flatMap((page) => {
    const lines = Array.isArray(page.lines) ? page.lines : []
    return lines
      .map((line) => ({ text: String(line.text || '').trim(), pageNumber: page.pageNumber }))
      .filter((line) => line.text)
  })
  if (sourceLines.length === 0) {
    sourceLines.push(
      ...String(fullText || '')
        .split(/\r?\n/)
        .map((text) => ({ text: text.trim(), pageNumber: null }))
        .filter((line) => line.text),
    )
  }

  let bestMatch = null
  for (const line of sourceLines) {
    const normalizedLine = line.text.toLowerCase()
    const score = terms.reduce((total, term) => total + Number(normalizedLine.includes(term)), 0)
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { ...line, score }
    }
  }

  if (!bestMatch) return { answer: 'Not found in the document.', citation: null }
  return {
    answer: bestMatch.text,
    citation: bestMatch.pageNumber === null || bestMatch.pageNumber === undefined
      ? { location: 'Page unavailable for this file format.' }
      : { page: bestMatch.pageNumber },
  }
}

module.exports = { answerQuestion }
