import path from 'path'

let extractor: any = null
let extractorLoading: Promise<any> | null = null

async function getExtractor(): Promise<any> {
  if (extractor) return extractor
  if (extractorLoading) return extractorLoading
  extractorLoading = (async () => {
    console.log('[CLIP] Importing @xenova/transformers...')
    const { pipeline } = await import('@xenova/transformers')
    console.log('[CLIP] Import done. Loading model...')
    extractor = await pipeline(
      'image-feature-extraction',
      'Xenova/clip-vit-base-patch32'
    )
    console.log('[CLIP] Model ready.')
    return extractor
  })()
  return extractorLoading
}

export async function preloadCLIP(): Promise<void> {
  await getExtractor()
}

export async function computeCLIPEmbedding(imageBuffer: Buffer): Promise<number[]> {
  const ext = await getExtractor()
  const { RawImage } = await import('@xenova/transformers')
  const blob = new Blob([imageBuffer])
  const img = await RawImage.fromBlob(blob)
  const out = await ext(img, { pooling: 'mean', normalize: true })
  return Array.from(out.data as Float32Array)
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  return denom === 0 ? 0 : Math.max(0, Math.min(1, dot / denom))
}

export async function scoreLayerCLIP(
  queryBuffer: Buffer,
  referenceBuffer: Buffer
): Promise<number> {
  const [qEmb, rEmb] = await Promise.all([
    computeCLIPEmbedding(queryBuffer),
    computeCLIPEmbedding(referenceBuffer)
  ])
  return cosineSimilarity(qEmb, rEmb)
}
