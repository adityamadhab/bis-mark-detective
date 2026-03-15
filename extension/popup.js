const API = 'http://localhost:3001'
const MAX = 5

document.addEventListener('DOMContentLoaded', () => {
  const scanBtn = document.getElementById('scanBtn')
  const status = document.getElementById('status')
  const results = document.getElementById('results')
  const summary = document.getElementById('summary')
  scanBtn.addEventListener('click', () => startScan(scanBtn, status, results, summary))
})

async function startScan(scanBtn, status, results, summary) {
  scanBtn.disabled = true
  scanBtn.textContent = 'Scanning...'
  status.style.color = '#888'
  status.textContent = 'Looking for certification marks...'
  results.innerHTML = ''
  summary.innerHTML = ''

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })

  chrome.tabs.sendMessage(tab.id, { action: 'getCandidates' }, async (resp) => {
    if (chrome.runtime.lastError || !resp) {
      showErr(status, 'Could not connect. Refresh the page and try again.')
      scanBtn.disabled = false
      scanBtn.textContent = 'Scan This Page'
      return
    }
    const candidates = resp.candidates.slice(0, MAX)
    if (candidates.length === 0) {
      status.textContent = 'No certification marks found on this page.'
      scanBtn.disabled = false
      scanBtn.textContent = 'Scan This Page'
      return
    }
    status.textContent = `Found ${candidates.length} mark(s). Analysing with 5-layer AI...`
    await scanImages(tab.id, candidates, status, results, summary)
    scanBtn.disabled = false
    scanBtn.textContent = 'Scan This Page'
  })
}

async function scanImages(tabId, srcs, status, results, summary) {
  let authentic = 0
  for (const src of srcs) {
    try {
      const b64resp = await sendMsg(tabId, { action: 'scanImage', src })
      if (!b64resp || b64resp.error || !b64resp.base64) continue
      const blob = await (await fetch(b64resp.base64)).blob()
      const fd = new FormData()
      fd.append('image', blob, 'mark.jpg')
      const apiResp = await fetch(`${API}/api/detect`, { method: 'POST', body: fd })
      const result = await apiResp.json()
      renderCard(src, result, results)
      if (result.verdict === 'authentic') authentic++
      chrome.tabs.sendMessage(tabId, {
        action: 'injectBadge', src, verdict: result.verdict, score: result.score
      })
    } catch (e) {
      console.error('scan error', src, e)
    }
  }
  const total = srcs.length
  const col = authentic === total ? '#1A7A3C' : authentic > 0 ? '#C47800' : '#B72020'
  summary.innerHTML = `<span style="color:${col}">${authentic} of ${total} mark(s) verified authentic</span>`
  status.textContent = 'Scan complete.'
}

function sendMsg(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, resp => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message))
      resolve(resp)
    })
  })
}

function verdictColor(v) {
  return v === 'authentic' ? '#1A7A3C' : v === 'suspicious' ? '#C47800' : '#B72020'
}

function renderCard(src, result, results) {
  const col = verdictColor(result.verdict)
  const icon = result.verdict === 'authentic' ? '✓' : result.verdict === 'suspicious' ? '⚠' : '✗'
  const layers = result.layers || {}
  const layerRows = [
    ['pHash', layers.pHash],
    ['CLIP', layers.clip],
    ['Shape', layers.shape],
    ['OCR', layers.ocr],
    ['Color', layers.palette]
  ].map(([label, val]) => {
    const pct = Math.round((val || 0) * 100)
    return `<div class="layer-row">
        <span class="layer-label">${label}</span>
        <div class="layer-bar">
          <div class="layer-fill" style="width:${pct}%;background:${col}"></div>
        </div>
        <span class="layer-pct">${pct}%</span>
      </div>`
  }).join('')

  const card = document.createElement('div')
  card.className = 'result-card'
  card.style.borderLeftColor = col
  card.innerHTML = `
    <img src="${encodeURI(src)}" alt="mark">
    <div class="result-info">
      <div class="mark-name">${escapeHtml(result.matchedMark || 'Unknown')}</div>
      <div class="verdict-row">
        <span class="verdict-badge" style="background:${col};color:white">
          ${icon} ${escapeHtml(result.verdict)}
        </span>
        <span class="score-val" style="color:${col}">${result.score}%</span>
      </div>
      <div>${layerRows}</div>
      <div class="hamming">Hamming: ${result.hammingDistance}/64</div>
    </div>`
  results.appendChild(card)
}

function escapeHtml(str) {
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}

function showErr(status, msg) {
  status.textContent = msg
  status.style.color = '#B72020'
}
