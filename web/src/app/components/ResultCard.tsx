interface ResultProps {
  result: {
    score: number
    verdict: string
    outcome: string
    matchedMark: string
    description: string
    hammingDistance: number
    layers: { pHash: number; clip: number; shape: number; ocr: number; palette: number }
    demo?: boolean
  }
}

const layerLabels: Record<string, string> = {
  pHash: 'pHash',
  clip: 'CLIP',
  shape: 'Shape',
  ocr: 'OCR',
  palette: 'Color'
}

function verdictConfig(verdict: string) {
  switch (verdict) {
    case 'authentic':
      return { bg: 'bg-green-700', icon: '✓', label: 'AUTHENTIC', barColor: 'bg-green-500' }
    case 'suspicious':
      return { bg: 'bg-amber-600', icon: '⚠', label: 'SUSPICIOUS', barColor: 'bg-amber-500' }
    default:
      return { bg: 'bg-red-700', icon: '✗', label: 'FAKE', barColor: 'bg-red-500' }
  }
}

function outcomePill(outcome: string) {
  switch (outcome) {
    case 'clean':
      return <span className="px-3 py-1 rounded-full bg-green-900/60 text-green-300 text-sm font-medium">Clean</span>
    case 'human_review':
      return <span className="px-3 py-1 rounded-full bg-amber-900/60 text-amber-300 text-sm font-medium">Needs Human Review</span>
    default:
      return <span className="px-3 py-1 rounded-full bg-red-900/60 text-red-300 text-sm font-medium">Auto-flagged</span>
  }
}

export default function ResultCard({ result }: ResultProps) {
  const cfg = verdictConfig(result.verdict)

  return (
    <div className="bg-gray-900 rounded-xl overflow-hidden border border-gray-800">
      {/* Demo banner */}
      {result.demo && (
        <div className="bg-amber-600/20 border-b border-amber-700 px-4 py-2 text-amber-300 text-sm text-center">
          Demo result — connect backend for real detection
        </div>
      )}

      {/* Verdict banner */}
      <div className={`${cfg.bg} px-6 py-4 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <span className="text-2xl">{cfg.icon}</span>
          <span className="text-xl font-bold text-white">{cfg.label}</span>
        </div>
        <span className="text-2xl font-bold text-white">{result.score} / 100</span>
      </div>

      <div className="p-6 space-y-5">
        {/* Outcome pill */}
        <div>{outcomePill(result.outcome)}</div>

        {/* Matched mark */}
        <div>
          <p className="font-bold text-lg text-gray-100">{result.matchedMark}</p>
          <p className="text-sm text-gray-400">{result.description}</p>
        </div>

        {/* Overall confidence bar */}
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-300">Overall Confidence</span>
            <span className="text-gray-300 font-medium">{result.score}%</span>
          </div>
          <div className="w-full bg-gray-800 rounded-full h-3">
            <div
              className={`${cfg.barColor} h-3 rounded-full transition-all`}
              style={{ width: `${result.score}%` }}
            />
          </div>
        </div>

        {/* Detection Layers */}
        <div>
          <h3 className="font-semibold text-gray-200 mb-3">Detection Layers</h3>
          <div className="space-y-2">
            {Object.entries(result.layers).map(([key, val]) => {
              const pct = Math.round(val * 100)
              return (
                <div key={key} className="flex items-center gap-3">
                  <span className="w-14 text-sm text-gray-400">{layerLabels[key] || key}</span>
                  <div className="flex-1 bg-gray-800 rounded-full h-2">
                    <div
                      className={`${cfg.barColor} h-2 rounded-full transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-sm text-gray-300">{pct}%</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Layer explanation */}
        <p className="text-xs text-gray-400 italic">
          pHash=exact match · CLIP=AI similarity · Shape=contour · OCR=text · Color=palette
        </p>
      </div>
    </div>
  )
}
