import sharp from 'sharp'

const HUE_BINS = 18
const SAT_BINS = 3
const VAL_BINS = 3
const TOTAL = HUE_BINS * SAT_BINS * VAL_BINS // 162

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6)
    else if (max === gn) h = 60 * ((bn - rn) / d + 2)
    else h = 60 * ((rn - gn) / d + 4)
    if (h < 0) h += 360
  }
  return [h, max === 0 ? 0 : d / max, max]
}

function buildHistogram(pixels: Buffer): number[] {
  const hist = new Array(TOTAL).fill(0)
  const n = pixels.length / 3
  for (let i = 0; i < pixels.length; i += 3) {
    const [h, s, v] = rgbToHsv(pixels[i], pixels[i + 1], pixels[i + 2])
    const hb = Math.min(HUE_BINS - 1, Math.floor(h / (360 / HUE_BINS)))
    const sb = Math.min(SAT_BINS - 1, Math.floor(s * SAT_BINS))
    const vb = Math.min(VAL_BINS - 1, Math.floor(v * VAL_BINS))
    hist[hb * (SAT_BINS * VAL_BINS) + sb * VAL_BINS + vb]++
  }
  return hist.map(v => v / n)
}

async function getPixels(buf: Buffer): Promise<Buffer> {
  return sharp(buf)
    .resize(128, 128, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer()
}

export async function scoreLayerPalette(
  queryBuffer: Buffer,
  referenceBuffer: Buffer
): Promise<number> {
  const [qp, rp] = await Promise.all([getPixels(queryBuffer), getPixels(referenceBuffer)])
  const qh = buildHistogram(qp), rh = buildHistogram(rp)
  let intersection = 0
  for (let i = 0; i < TOTAL; i++) intersection += Math.min(qh[i], rh[i])
  return Math.max(0, Math.min(1, intersection))
}
