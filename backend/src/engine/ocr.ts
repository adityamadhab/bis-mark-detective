import Tesseract from 'tesseract.js'

async function extractText(buf: Buffer): Promise<string> {
  const result = await Tesseract.recognize(buf, 'eng', { logger: () => {} })
  return result.data.text.toLowerCase().trim()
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

export async function scoreLayerOCR(
  queryBuffer: Buffer,
  referenceBuffer: Buffer
): Promise<number> {
  const [qt, rt] = await Promise.all([
    extractText(queryBuffer),
    extractText(referenceBuffer)
  ])
  if (qt.length === 0 && rt.length === 0) return 0.5
  const maxLen = Math.max(qt.length, rt.length, 1)
  const levSim = 1 - levenshtein(qt, rt) / maxLen
  const jacSim = jaccard(qt, rt)
  return Math.max(0, Math.min(1, levSim * 0.4 + jacSim * 0.6))
}
