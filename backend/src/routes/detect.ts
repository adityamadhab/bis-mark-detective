import { Router, Request, Response } from 'express'
import multer from 'multer'
import { compareToReference, DEMO_RESULT } from '../engine/detector'

const router = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(new Error('Only image files are accepted'))
  }
})

// POST /api/detect — upload image file
router.post('/', upload.single('image'), async (req: Request, res: Response) => {
  try {
    console.log('[Route] POST /api/detect received, file size:', req.file?.size)
    if (!req.file) {
      res.status(400).json({ success: false, error: 'No image file provided' })
      return
    }
    const result = await compareToReference(req.file.buffer)
    console.log('[Route] Detection complete, score:', result.score)
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Detection failed', message: err.message })
  }
})

// POST /api/detect/url — provide image URL, server fetches it
router.post('/url', async (req: Request, res: Response) => {
  try {
    const { imageUrl } = req.body as { imageUrl?: string }
    if (!imageUrl) {
      res.status(400).json({ success: false, error: 'imageUrl is required' })
      return
    }
    // Validate URL scheme to prevent SSRF
    let parsedUrl: URL
    try {
      parsedUrl = new URL(imageUrl)
    } catch {
      res.status(400).json({ success: false, error: 'Invalid URL format' })
      return
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      res.status(400).json({ success: false, error: 'Only HTTP/HTTPS URLs are allowed' })
      return
    }
    const response = await fetch(imageUrl)
    if (!response.ok) {
      res.status(400).json({ success: false, error: 'Could not fetch image from URL' })
      return
    }
    const buffer = Buffer.from(await response.arrayBuffer())
    const result = await compareToReference(buffer)
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Detection failed', message: err.message })
  }
})

// GET /api/detect/demo — mock result for presentation
router.get('/demo', (_req: Request, res: Response) => {
  res.json(DEMO_RESULT)
})

export default router
