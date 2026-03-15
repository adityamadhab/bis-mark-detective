// Find candidate certification mark images on the page
function findCandidates() {
  const imgs = Array.from(document.querySelectorAll('img'))
  const keywords = ['isi', 'hallmark', 'bis', 'certified', 'certification',
    'mark', 'logo', 'quality', 'standard']
  return imgs
    .filter(img => {
      if (!img.src || img.src.startsWith('data:')) return false
      const bySize = img.naturalWidth > 0 && img.naturalWidth <= 200
        && img.naturalHeight > 0 && img.naturalHeight <= 200
      const byKw = keywords.some(k => img.src.toLowerCase().includes(k))
      return bySize || byKw
    })
    .slice(0, 15)
    .map(img => img.src)
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'getCandidates') {
    sendResponse({ candidates: findCandidates() })
    return true
  }

  if (message.action === 'scanImage') {
    fetch(message.src)
      .then(r => r.blob())
      .then(blob => {
        const reader = new FileReader()
        reader.onloadend = () => sendResponse({ base64: reader.result })
        reader.readAsDataURL(blob)
      })
      .catch(err => sendResponse({ error: err.message }))
    return true
  }

  if (message.action === 'injectBadge') {
    const { src, verdict, score } = message
    document.querySelectorAll('img').forEach(img => {
      if (img.src !== src && img.currentSrc !== src) return
      const parent = img.parentElement
      if (!parent) return
      const old = parent.querySelector('.bis-badge')
      if (old) old.remove()
      const badge = document.createElement('div')
      badge.className = 'bis-badge'
      badge.style.cssText =
        'position:absolute;top:2px;left:2px;z-index:99999;font-size:10px;' +
        'padding:2px 6px;border-radius:4px;font-weight:bold;color:white;' +
        'pointer-events:none;font-family:system-ui,sans-serif;' +
        (verdict === 'authentic' ? 'background:#1A7A3C' :
          verdict === 'suspicious' ? 'background:#C47800' : 'background:#B72020')
      badge.textContent =
        verdict === 'authentic' ? `✓ ${score}%` :
          verdict === 'suspicious' ? `⚠ ${score}%` : `✗ ${score}%`
      if (window.getComputedStyle(parent).position === 'static')
        parent.style.position = 'relative'
      parent.appendChild(badge)
    })
    sendResponse({ ok: true })
    return true
  }
})
