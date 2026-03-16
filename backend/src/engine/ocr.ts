import Tesseract from 'tesseract.js'
import sharp from 'sharp'

async function ocrFromBuffer(pngBuf: Buffer): Promise<string> {
  const result = await Tesseract.recognize(pngBuf, 'eng', { logger: () => {} })
  return result.data.text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

async function extractText(buf: Buffer): Promise<string> {
  // Strategy 1: gentle preprocessing (greyscale + normalize + sharpen, no threshold)
  // Strategy 2: negated for light-on-dark text (white text on black background)
  // Strategy 3: high threshold to isolate only bright regions
  const strategies = await Promise.all([
    sharp(buf).greyscale().normalize().sharpen().resize(800, 800, { fit: 'inside' }).png().toBuffer(),
    sharp(buf).greyscale().negate().normalize().sharpen().resize(800, 800, { fit: 'inside' }).png().toBuffer(),
    sharp(buf).greyscale().normalize().threshold(200).resize(800, 800, { fit: 'inside' }).png().toBuffer()
  ])
  const texts = await Promise.all(strategies.map(b => ocrFromBuffer(b)))
  // Merge all strategies: unique multi-char tokens from all three approaches
  const allTokens = new Set<string>()
  for (const t of texts) {
    for (const tok of t.split(/\s+/).filter(Boolean)) allTokens.add(tok)
  }
  return [...allTokens].join(' ')
}

/** Known keywords associated with each mark type (lowercase). */
const MARK_KEYWORDS: Record<string, string[]> = {
  'isi mark': ['isi', 'ist'],
  'hallmark': ['hallmark', 'bis', 'huid'],
  'agmark': ['agmark'],
  'fssai': ['fssai'],
  'bis crs mark': ['bis', 'crs', 'compulsory'],
  'bee star label': ['bee', 'star', 'energy'],
  'woolmark': ['woolmark', 'wool'],
  'bis precious metal hallmark': ['hallmark', 'bis', 'precious']
}

/** Extra regex patterns (e.g. IS standard numbers, license numbers) */
const MARK_PATTERNS: Record<string, RegExp[]> = {
  'isi mark': [/\bis\s*\d{3,}/, /\b4151\b/, /\b\d{7,}\b/, /cm\s*\/\s*l/],
}

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
  return dp[m][n]
}

function jaccard(a: string, b: string): number {
  const sa = new Set(a.split(/\s+/).filter(Boolean))
  const sb = new Set(b.split(/\s+/).filter(Boolean))
  if (sa.size === 0 && sb.size === 0) return 1
  const inter = [...sa].filter(x => sb.has(x)).length
  const union = new Set([...sa, ...sb]).size
  return inter / union
}

/**
 * Recall-biased keyword matching: checks what fraction of reference words
 * appear anywhere in the query text. Real-world photos often contain
 * additional text (IS numbers, license codes) that should not penalise the score.
 */
function recallKeywords(queryText: string, refText: string): number {
  const refWords = refText.split(/\s+/).filter(Boolean)
  if (refWords.length === 0) return 0.5
  const hits = refWords.filter(w => queryText.includes(w)).length
  return hits / refWords.length
}

export async function scoreLayerOCR(
  queryBuffer: Buffer,
  referenceBuffer: Buffer,
  markName?: string
): Promise<number> {
  try {
    const [qt, rt] = await Promise.all([
      extractText(queryBuffer),
      extractText(referenceBuffer)
    ])
    console.log(`[OCR] query="${qt}"  ref="${rt}"  mark="${markName ?? ''}"`)
    if (qt.length === 0 && rt.length === 0) return 0.5

    // When the reference image is a clean logo with little/no readable text,
    // fall back to checking for mark-specific keywords in the query.
    // Logos often produce very short/garbled OCR (e.g. "ist" for ISI logo).
    const refWords = rt.split(/\s+/).filter(Boolean)
    if (refWords.length <= 2 && markName) {
      const key = markName.toLowerCase()
      const keywords = MARK_KEYWORDS[key] ?? []
      const patterns = MARK_PATTERNS[key] ?? []
      const total = keywords.length + patterns.length
      if (total === 0) return 0.5
      const kwHits = keywords.filter(k => qt.includes(k)).length
      const patHits = patterns.filter(p => p.test(qt)).length
      const hits = kwHits + patHits
      // Any single match is meaningful evidence; scale from 0.5 (1 hit) to 1.0 (all hits)
      const score = hits === 0 ? 0 : 0.5 + 0.5 * (hits / total)
      console.log(`[OCR] keyword fallback: ${hits}/${total} (kw=${kwHits}, pat=${patHits}) → ${score.toFixed(2)}`)
      return score
    }

    // If reference has text, use recall-based matching (tolerant of extra query text)
    const recall = recallKeywords(qt, rt)
    const jacSim = jaccard(qt, rt)
    const maxLen = Math.max(qt.length, rt.length, 1)
    const levSim = 1 - levenshtein(qt, rt) / maxLen
    return Math.max(0, Math.min(1, recall * 0.55 + jacSim * 0.25 + levSim * 0.20))
  } catch (err: any) {
    console.error('[OCR] Failed to process image:', err.message)
    return 0
  }
}
