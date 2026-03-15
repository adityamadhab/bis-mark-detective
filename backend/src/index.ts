import express from 'express'
import cors from 'cors'
import detectRouter from './routes/detect'

const app = express()
app.use(cors({ origin: '*' }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use('/api/detect', detectRouter)

app.get('/', (_req, res) => {
  res.json({
    status: 'BIS Mark Detective API running',
    version: '1.0.0',
    endpoints: {
      upload: 'POST /api/detect          (multipart image)',
      url: 'POST /api/detect/url      (JSON: { imageUrl })',
      demo: 'GET  /api/detect/demo'
    }
  })
})

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ success: false, error: 'Internal server error' })
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => {
  console.log(`API running → http://localhost:${PORT}`)
  console.log('Models will load lazily on first detection request.')
})
