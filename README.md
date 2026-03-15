# BIS Mark Detective

**Team Vortex** · BIS Hackathon 2026 · Jorhat Engineering College

Detects whether certification logos (ISI Mark, Hallmark, FSSAI, Agmark, Woolmark) on product images are authentic or fake using a 5-layer AI detection pipeline.

## Setup

### 1. Download reference images

Put official mark images in `backend/data/reference-images/`:

| File           | Source                |
|----------------|-----------------------|
| isi-mark.png   | bis.gov.in            |
| hallmark.png   | bis.gov.in            |
| fssai.png      | fssai.gov.in          |
| agmark.png     | agmarknet.gov.in      |
| woolmark.png   | woolmark.com          |

### 2. Run the seed script

```bash
cd backend
npm install
npm run seed
```

Downloads CLIP model (~90MB) on first run, takes ~2 min.

### 3. Start backend

```bash
cd backend
npm run dev
```

API at http://localhost:3001

### 4. Start website (separate terminal)

```bash
cd web
npm install
npm run dev
```

Website at http://localhost:3000

### 5. Load Chrome extension

1. Go to `chrome://extensions`
2. Enable Developer mode
3. Click "Load unpacked"
4. Select the `extension/` folder

## Test

```bash
curl http://localhost:3001/
curl http://localhost:3001/api/detect/demo
```

Open http://localhost:3000 and upload a real ISI mark image.

## Detection Pipeline

| Layer | Name  | Weight | What it catches                          |
|-------|-------|--------|------------------------------------------|
| 1     | pHash | 10%    | Exact match gate                         |
| 2     | CLIP  | 35%    | AI semantic similarity (recolor/reshape) |
| 3     | Shape | 25%    | Contour + ORB keypoint matching          |
| 4     | OCR   | 15%    | Text structure comparison                |
| 5     | Color | 15%    | HSV palette fingerprint                  |

**Verdict:** ≥90 → Authentic · 60–89 → Suspicious · <60 → Fake

## Troubleshooting

- `sharp` fails on Windows → `npm install --ignore-scripts=false`
- `opencv-js` WASM error → same fix above, or use WSL2
- CLIP model slow → only loads once per server start, then cached
