import fs from 'fs'
import path from 'path'
import { computeHash, scoreFromHash, hammingDistance } from './phash'
import { scoreLayerCLIP, preloadCLIP, computeCLIPEmbedding, cosineSimilarity } from './clip'
import { scoreLayerShape, preloadOpenCV } from './shape'
import { scoreLayerOCR } from './ocr'
import { scoreLayerPalette } from './palette'

let modelsReady = false
let modelsLoading: Promise<void> | null = null
async function ensureModels(): Promise<void> {
  if (modelsReady) return
  if (modelsLoading) return modelsLoading
  modelsLoading = (async () => {
    console.log('[ensureModels] Starting OpenCV...')
    await preloadOpenCV()
    console.log('[ensureModels] OpenCV done. Starting CLIP...')
    await preloadCLIP()
    console.log('[ensureModels] CLIP done. All models ready.')
    modelsReady = true
  })()
  return modelsLoading
}

export interface MarkEntry {
  name: string
  description: string
  hash: string
  embedding: number[]
  referenceImagePath: string
}

export interface LayerScores {
  pHash: number
  clip: number
  shape: number
  ocr: number
  palette: number
}

export interface DetectionResult {
  success: boolean
  score: number
  verdict: 'authentic' | 'suspicious' | 'fake'
  outcome: 'clean' | 'human_review' | 'auto_flag'
  matchedMark: string
  description: string
  layers: LayerScores
  hammingDistance: number
  demo?: boolean
}

const WEIGHTS = { pHash: 0.05, clip: 0.50, shape: 0.10, ocr: 0.20, palette: 0.15 }
const AUTH_T = 80
const SUSP_T = 55

function loadMarks(): MarkEntry[] {
  const candidates = [
    path.join(__dirname, '../../data/marks.json'),
    path.join(process.cwd(), 'data/marks.json')
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'))
  }
  throw new Error('marks.json not found. Run: npm run seed')
}

function loadRefImage(mark: MarkEntry): Buffer | null {
  const base = [
    path.join(__dirname, '../../data/reference-images', mark.referenceImagePath),
    path.join(process.cwd(), 'data/reference-images', mark.referenceImagePath)
  ]
  for (const p of base) {
    if (fs.existsSync(p)) return fs.readFileSync(p)
  }
  return null
}

async function identifyMark(
  queryBuffer: Buffer,
  marks: MarkEntry[]
): Promise<{ mark: MarkEntry; clipSim: number }[]> {
  const queryEmb = await computeCLIPEmbedding(queryBuffer)
  const ranked = marks
    .map(mark => ({
      mark,
      clipSim: mark.embedding?.length > 0 ? cosineSimilarity(queryEmb, mark.embedding) : 0
    }))
    .sort((a, b) => b.clipSim - a.clipSim)

  console.log('[Identify] CLIP similarity ranking:')
  ranked.forEach(({ mark, clipSim }) =>
    console.log(`  ${mark.name}: ${clipSim.toFixed(4)}`)
  )
  return ranked
}

async function verifyAgainstMark(
  queryBuffer: Buffer,
  queryHash: string,
  mark: MarkEntry,
  clipSimFromPhase1: number
): Promise<{ score: number; layers: LayerScores; hd: number }> {
  const refBuf = loadRefImage(mark)

  const l1 = scoreFromHash(queryHash, mark.hash)
  const hd = hammingDistance(queryHash, mark.hash || '')

  let l2 = clipSimFromPhase1
  let l3 = 0, l4 = 0, l5 = 0

  if (refBuf) {
    const withLog = (name: string, p: Promise<number>) =>
      p.then(v => { console.log(`[Verify] ${mark.name} ${name}: ${v.toFixed(2)}`); return v })
       .catch(e => { console.error(`[Verify] ${mark.name} ${name} error: ${e.message}`); return 0 })

    ;[l3, l4, l5] = await Promise.all([
      withLog('Shape', scoreLayerShape(queryBuffer, refBuf)),
      withLog('OCR', scoreLayerOCR(queryBuffer, refBuf, mark.name)),
      withLog('Palette', scoreLayerPalette(queryBuffer, refBuf))
    ])
  }

  console.log(`[Verify] ${mark.name} — pHash=${l1.toFixed(2)} clip=${l2.toFixed(2)} shape=${l3.toFixed(2)} ocr=${l4.toFixed(2)} palette=${l5.toFixed(2)}`)

  const combined = l1 * WEIGHTS.pHash + l2 * WEIGHTS.clip + l3 * WEIGHTS.shape +
    l4 * WEIGHTS.ocr + l5 * WEIGHTS.palette
  const score = Math.round(combined * 100)

  return {
    score,
    layers: {
      pHash: +l1.toFixed(2),
      clip: +l2.toFixed(2),
      shape: +l3.toFixed(2),
      ocr: +l4.toFixed(2),
      palette: +l5.toFixed(2)
    },
    hd
  }
}

export async function compareToReference(queryBuffer: Buffer): Promise<DetectionResult> {
  await ensureModels()
  const marks = loadMarks()
  const queryHash = await computeHash(queryBuffer)

  const ranked = await identifyMark(queryBuffer, marks)
  const bestCandidate = ranked[0]

  const candidatesToVerify = [ranked[0]]
  if (ranked.length > 1 && ranked[0].clipSim - ranked[1].clipSim < 0.08) {
    candidatesToVerify.push(ranked[1])
  }

  let bestScore = -1
  let bestMark = marks[0]
  let bestLayers: LayerScores = { pHash: 0, clip: 0, shape: 0, ocr: 0, palette: 0 }
  let bestHamm = 64

  for (const { mark, clipSim } of candidatesToVerify) {
    console.log(`[Detect] Full verification: ${mark.name} (CLIP sim=${clipSim.toFixed(4)})`)
    const result = await verifyAgainstMark(queryBuffer, queryHash, mark, clipSim)

    if (result.score > bestScore) {
      bestScore = result.score
      bestMark = mark
      bestLayers = result.layers
      bestHamm = result.hd
    }
  }

  // ---------- Final scoring ----------
  // Pixel-level layers (pHash, shape, palette) are unreliable for real-world
  // photos vs clean references. CLIP is the only robust signal.
  // Strategy: use CLIP similarity as the primary confidence axis, let supporting
  // layers contribute a bonus/penalty.
  const clipSim1 = ranked[0]?.clipSim ?? 0
  const clipSim2 = ranked.length > 1 ? ranked[1].clipSim : 0
  const clipGap = clipSim1 - clipSim2

  // Base score from CLIP (scaled so 0.55 sim → 50, 0.75 → 80, 1.0 → 100)
  const clipBase = Math.round(Math.max(0, Math.min(100, 50 + (clipSim1 - 0.55) * 150)))

  // Supporting evidence from other layers (each 0-1)
  const supportScore =
    bestLayers.shape * 0.25 +
    bestLayers.ocr * 0.40 +
    bestLayers.palette * 0.20 +
    bestLayers.pHash * 0.15
  // Support adjusts ±15 points around the CLIP base
  const supportAdjust = Math.round((supportScore - 0.3) * 30)

  // Discrimination bonus: large gap to 2nd mark → more confident
  const gapBonus = clipGap >= 0.12 ? 5 : clipGap >= 0.08 ? 3 : 0

  bestScore = Math.max(0, Math.min(100, clipBase + supportAdjust + gapBonus))
  console.log(`[Detect] Score: clipBase=${clipBase} support=${supportAdjust} gapBonus=${gapBonus} → ${bestScore}`)

  const verdict: DetectionResult['verdict'] =
    bestScore >= AUTH_T ? 'authentic' : bestScore >= SUSP_T ? 'suspicious' : 'fake'
  const outcome: DetectionResult['outcome'] =
    bestScore >= AUTH_T ? 'clean' : bestScore >= SUSP_T ? 'human_review' : 'auto_flag'

  return {
    success: true, score: bestScore, verdict, outcome,
    matchedMark: bestMark.name, description: bestMark.description,
    layers: bestLayers, hammingDistance: bestHamm
  }
}

export const DEMO_RESULT: DetectionResult = {
  success: true, score: 93, verdict: 'authentic', outcome: 'clean',
  matchedMark: 'ISI Mark',
  description: 'Bureau of Indian Standards product certification mark',
  layers: { pHash: 0.92, clip: 0.96, shape: 0.88, ocr: 0.91, palette: 0.94 },
  hammingDistance: 4, demo: true
}
