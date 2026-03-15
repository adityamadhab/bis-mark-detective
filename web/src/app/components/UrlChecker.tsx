'use client'

import { useState } from 'react'
import ResultCard from './ResultCard'

export default function UrlChecker() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!url.trim()) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch('/api/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: url.trim() })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setError(data.error || 'Detection failed')
      } else {
        setResult(data)
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Paste product image URL here"
        className="w-full py-3 px-4 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none transition-colors"
      />

      <button
        onClick={handleSubmit}
        disabled={!url.trim() || loading}
        className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 text-white font-medium rounded-lg transition-colors"
      >
        {loading ? 'Fetching and analysing...' : 'Check URL'}
      </button>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {result && <ResultCard result={result} />}
    </div>
  )
}
