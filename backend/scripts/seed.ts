import fs from 'fs'
import path from 'path'
import { computeHash } from '../src/engine/phash'
import { computeCLIPEmbedding } from '../src/engine/clip'

interface MarkEntry {
  name: string
  description: string
  hash: string
  embedding: number[]
  referenceImagePath: string
}

const MARKS_PATH = path.join(__dirname, '../data/marks.json')
const IMAGES_DIR = path.join(__dirname, '../data/reference-images')

async function seed() {
  console.log('\n=== BIS Mark Detective — Seed Script ===\n')
  const marks: MarkEntry[] = JSON.parse(fs.readFileSync(MARKS_PATH, 'utf-8'))
  let updated = 0, skipped = 0

  for (const mark of marks) {
    const imgPath = path.join(IMAGES_DIR, mark.referenceImagePath)
    if (!fs.existsSync(imgPath)) {
      console.warn(`  SKIP  ${mark.name} — file not found: ${mark.referenceImagePath}`)
      skipped++
      continue
    }
    console.log(`  Processing: ${mark.name}`)
    const buf = fs.readFileSync(imgPath)

    mark.hash = await computeHash(buf)
    console.log(`    pHash     : ${mark.hash}`)

    console.log(`    CLIP embed: computing (may take 10–30s first time)...`)
    mark.embedding = await computeCLIPEmbedding(buf)
    console.log(`    CLIP embed: [${mark.embedding.slice(0, 3).map(v => v.toFixed(4)).join(', ')}...] (${mark.embedding.length} dims)`)

    updated++
  }

  fs.writeFileSync(MARKS_PATH, JSON.stringify(marks, null, 2))
  console.log(`\n✓ Done. Updated: ${updated}  Skipped: ${skipped}`)
  console.log(`✓ Written → ${MARKS_PATH}`)
  if (skipped > 0) {
    console.log(`\nDownload missing images to: ${IMAGES_DIR}`)
    console.log('Then run npm run seed again.\n')
  }
  process.exit(0)
}

seed().catch(err => { console.error('Seed failed:', err); process.exit(1) })
