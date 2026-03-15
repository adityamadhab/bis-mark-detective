import fs from 'fs'
import path from 'path'
import { computeHash, scoreFromHash, hammingDistance } from './phash'
import { scoreLayerCLIP, preloadCLIP } from './clip'
import { scoreLayerShape, preloadOpenCV } from './shape'
import { scoreLayerOCR } from './ocr'
import { scoreLayerPalette } from './palette'

// CLIP and OpenCV WASM cannot be loaded concurrently — they deadlock.
// Ensure sequential initialization before any detection runs.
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

const WEIGHTS = { pHash: 0.10, clip: 0.35, shape: 0.25, ocr: 0.15, palette: 0.15 }
const AUTH_T = 90
const SUSP_T = 60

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

export async function compareToReference(queryBuffer: Buffer): Promise<DetectionResult> {
  await ensureModels()
  const marks = loadMarks()
  const queryHash = await computeHash(queryBuffer)

  let bestScore = -1
  let bestMark = marks[0]
  let bestLayers: LayerScores = { pHash: 0, clip: 0, shape: 0, ocr: 0, palette: 0 }
  let bestHamm = 64

  for (const mark of marks) {
    const refBuf = loadRefImage(mark)
    console.log(`[Detect] Processing mark: ${mark.name}, refBuf: ${refBuf ? refBuf.length : 'null'}`)

    // Layer 1 — pHash (always runs)
    const l1 = scoreFromHash(queryHash, mark.hash)
    const hd = hammingDistance(queryHash, mark.hash || '')
    console.log(`[Detect] ${mark.name} pHash: ${l1.toFixed(2)}`)

    // Layers 2-5 need the reference image file
    let l2 = 0, l3 = 0, l4 = 0, l5 = 0
    if (refBuf) {
      console.log(`[Detect] ${mark.name} running layers 2-5...`)
      const withLog = (name: string, p: Promise<number>) =>
        p.then(v => { console.log(`[Detect] ${mark.name} ${name} done: ${v.toFixed(2)}`); return v })
         .catch(e => { console.error(`[Detect] ${mark.name} ${name} error: ${e.message}`); return 0 })
      ;[l2, l3, l4, l5] = await Promise.all([
        withLog('CLIP', scoreLayerCLIP(queryBuffer, refBuf)),
        withLog('Shape', scoreLayerShape(queryBuffer, refBuf)),
        withLog('OCR', scoreLayerOCR(queryBuffer, refBuf)),
        withLog('Palette', scoreLayerPalette(queryBuffer, refBuf))
      ])
      console.log(`[Detect] ${mark.name} layers done: clip=${l2.toFixed(2)} shape=${l3.toFixed(2)} ocr=${l4.toFixed(2)} palette=${l5.toFixed(2)}`)
    } else {
      // No reference image available — use pHash for all layers
      l2 = l3 = l4 = l5 = l1
    }

    const combined = l1 * WEIGHTS.pHash + l2 * WEIGHTS.clip + l3 * WEIGHTS.shape +
      l4 * WEIGHTS.ocr + l5 * WEIGHTS.palette
    const score = Math.round(combined * 100)

    if (score > bestScore) {
      bestScore = score
      bestMark = mark
      bestHamm = hd
      bestLayers = {
        pHash: +l1.toFixed(2),
        clip: +l2.toFixed(2),
        shape: +l3.toFixed(2),
        ocr: +l4.toFixed(2),
        palette: +l5.toFixed(2)
      }
    }
  }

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
