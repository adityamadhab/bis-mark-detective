import { NextRequest, NextResponse } from 'next/server'

const BACKEND = process.env.BACKEND_URL || 'http://localhost:3001'

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const res = await fetch(`${BACKEND}/api/detect`, {
        method: 'POST',
        body: formData
      })
      const data = await res.json()
      return NextResponse.json(data, { status: res.status })
    } else {
      const body = await req.json()
      const res = await fetch(`${BACKEND}/api/detect/url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const data = await res.json()
      return NextResponse.json(data, { status: res.status })
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: 'API proxy error', message: err.message },
      { status: 500 }
    )
  }
}
