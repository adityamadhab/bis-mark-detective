import sharp from 'sharp'

export async function computeHash(imageBuffer: Buffer): Promise<string> {
  const { data } = await sharp(imageBuffer)
    .resize(8, 8, { fit: 'fill' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const pixels = Array.from(data)
  const mean = pixels.reduce((s, p) => s + p, 0) / pixels.length
  return pixels.map(p => (p > mean ? '1' : '0')).join('')
}

export function hammingDistance(a: string, b: string): number {
  let d = 0
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i++) if (a[i] !== b[i]) d++
  return d
}

export function scoreFromHash(queryHash: string, refHash: string): number {
  if (!refHash || refHash.length === 0) return 0
  const dist = hammingDistance(queryHash, refHash)
  return Math.max(0, Math.min(1, 1 - dist / 64))
}
