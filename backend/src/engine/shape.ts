import sharp from 'sharp'

let cv: any = null
let cvReady: Promise<void> | null = null

function ensureCVLoaded(): Promise<void> {
  if (cvReady) return cvReady
  cvReady = new Promise<void>(resolve => {
    console.log('[Shape] Loading OpenCV WASM...')
    const m = require('@techstark/opencv-js')
    m.then(() => {
      cv = m
      console.log('[Shape] OpenCV ready.')
      resolve()
    })
  })
  return cvReady
}


export async function preloadOpenCV(): Promise<void> {
  await ensureCVLoaded()
}

async function toGreyArray(buf: Buffer, size = 256): Promise<Uint8Array> {
  const { data } = await sharp(buf)
    .resize(size, size, { fit: 'fill' })
    .greyscale()
    .normalize()   // stretch contrast for noisy real-world photos
    .sharpen()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return new Uint8Array(data)
}

function huMomentsScore(cv: any, qArr: Uint8Array, rArr: Uint8Array, size: number): number {
  const qMat = cv.matFromArray(size, size, cv.CV_8UC1, qArr)
  const rMat = cv.matFromArray(size, size, cv.CV_8UC1, rArr)
  const qEdge = new cv.Mat(), rEdge = new cv.Mat()
  cv.Canny(qMat, qEdge, 50, 150)
  cv.Canny(rMat, rEdge, 50, 150)

  const qC = new cv.MatVector(), rC = new cv.MatVector()
  const qH = new cv.Mat(), rH = new cv.Mat()
  cv.findContours(qEdge, qC, qH, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
  cv.findContours(rEdge, rC, rH, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)

  let score = 0
  if (qC.size() > 0 && rC.size() > 0) {
    let qIdx = 0, rIdx = 0, qMax = 0, rMax = 0
    for (let i = 0; i < qC.size(); i++) {
      const a = cv.contourArea(qC.get(i))
      if (a > qMax) { qMax = a; qIdx = i }
    }
    for (let i = 0; i < rC.size(); i++) {
      const a = cv.contourArea(rC.get(i))
      if (a > rMax) { rMax = a; rIdx = i }
    }
    const dist = cv.matchShapes(qC.get(qIdx), rC.get(rIdx), cv.CONTOURS_MATCH_I2, 0)
    score = Math.max(0, Math.min(1, 1 - dist * 10))
  }

  ;[qMat, rMat, qEdge, rEdge, qC, rC, qH, rH].forEach(m => { try { m.delete() } catch (_) {} })
  return score
}

function orbScore(cv: any, qArr: Uint8Array, rArr: Uint8Array, size: number): number {
  const qMat = cv.matFromArray(size, size, cv.CV_8UC1, qArr)
  const rMat = cv.matFromArray(size, size, cv.CV_8UC1, rArr)
  const orb = new cv.ORB(500)
  const mask = new cv.Mat()
  const qKp = new cv.KeyPointVector(), rKp = new cv.KeyPointVector()
  const qD = new cv.Mat(), rD = new cv.Mat()

  orb.detectAndCompute(qMat, mask, qKp, qD)
  orb.detectAndCompute(rMat, mask, rKp, rD)

  let score = 0
  if (qD.rows > 0 && rD.rows > 0) {
    const matcher = new cv.BFMatcher(cv.NORM_HAMMING, true)
    const matches = new cv.DMatchVector()
    matcher.match(qD, rD, matches)
    let good = 0
    for (let i = 0; i < matches.size(); i++) {
      if (matches.get(i).distance < 40) good++
    }
    score = Math.min(1.0, good / 20)
    matches.delete()
    matcher.delete()
  }

  ;[qMat, rMat, orb, mask, qKp, rKp, qD, rD].forEach(m => { try { m.delete() } catch (_) {} })
  return score
}

export async function scoreLayerShape(
  queryBuffer: Buffer,
  referenceBuffer: Buffer
): Promise<number> {
  await ensureCVLoaded()
  const SIZE = 256
  const [qArr, rArr] = await Promise.all([
    toGreyArray(queryBuffer, SIZE),
    toGreyArray(referenceBuffer, SIZE)
  ])
  const hu = huMomentsScore(cv, qArr, rArr, SIZE)
  const orb = orbScore(cv, qArr, rArr, SIZE)
  return (hu * 0.5) + (orb * 0.5)
}
