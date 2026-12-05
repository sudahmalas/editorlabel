import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import { formatCssFontFamily, resolveWidgetDisplayValue } from '@/constants/erpWidgets'

const MAX_THUMBNAIL_BYTES = 58000

const loadImageSafe = (src) =>
  new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    if (!String(src).startsWith('data:')) {
      img.crossOrigin = 'anonymous'
    }
    const timer = window.setTimeout(() => resolve(null), 1500)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = src
  })

const renderBarcodeToImage = async (widget, value) => {
  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    JsBarcode(svg, value, {
      format: widget.barcodeFormat || 'CODE128',
      displayValue: widget.showText !== false,
      font: 'monospace',
      fontSize: Math.max(8, (Number(widget.barcodeFontSize) || 8) * 1.4),
      margin: 0,
      width: 2,
      height: 48,
      background: 'transparent',
      lineColor: '#000000',
    })
    const serialized = new XMLSerializer().serializeToString(svg)
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`
    return await loadImageSafe(encoded)
  } catch {
    return null
  }
}

const renderQrToCanvas = async (widget, value, sizePx) => {
  try {
    const c = document.createElement('canvas')
    const dim = Math.max(48, Math.round(sizePx))
    await QRCode.toCanvas(c, value, {
      width: dim,
      margin: 0,
      errorCorrectionLevel: widget.errorCorrectionLevel || 'M',
      color: {
        dark: '#000000',
        light: '#00000000',
      },
    })
    return c
  } catch {
    return null
  }
}

const drawRoundedRectPath = (ctx, x, y, w, h, r) => {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

const wrapTextLines = (ctx, text, maxWidth) => {
  const paragraphs = String(text ?? '').split('\n')
  const lines = []
  for (const para of paragraphs) {
    if (!para) {
      lines.push('')
      continue
    }
    const words = para.split(/(\s+)/)
    let current = ''
    for (const token of words) {
      const candidate = current + token
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate
      } else {
        lines.push(current.trimEnd())
        current = token.trimStart()
      }
    }
    if (current) lines.push(current.trimEnd())
  }
  return lines.length ? lines : ['']
}

const renderCanvasAtScale = async (page, widgets, targetMaxDim) => {
  const widthMm = Math.max(5, Number(page?.widthMm || 50))
  const heightMm = Math.max(5, Number(page?.heightMm || 30))
  const ratio = widthMm / heightMm
  const widthPx = ratio >= 1 ? targetMaxDim : Math.max(60, Math.round(targetMaxDim * ratio))
  const heightPx = ratio >= 1 ? Math.max(60, Math.round(targetMaxDim / ratio)) : targetMaxDim
  const pxPerMm = widthPx / widthMm

  const canvas = document.createElement('canvas')
  canvas.width = widthPx
  canvas.height = heightPx
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = page?.backgroundColor || '#ffffff'
  ctx.fillRect(0, 0, widthPx, heightPx)

  const ordered = [...(widgets || [])]
    .filter((w) => w && w.visible !== false)
    .sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0))

  for (const w of ordered) {
    const x = (Number(w.leftMm) || 0) * pxPerMm
    const y = (Number(w.topMm) || 0) * pxPerMm
    const bw = Math.max(1, (Number(w.widthMm) || 1) * pxPerMm)
    const bh = Math.max(1, (Number(w.heightMm) || 0.5) * pxPerMm)
    const rotDeg = Number(w.rotate || 0)

    ctx.save()
    if (rotDeg) {
      ctx.translate(x + bw / 2, y + bh / 2)
      ctx.rotate((rotDeg * Math.PI) / 180)
      ctx.translate(-(x + bw / 2), -(y + bh / 2))
    }

    if (w.type === 'label-container') {
      const r = Math.max(0, Number(w.radius) || 0) * pxPerMm
      const lineW = Math.max(0, Number(w.borderWidth) || 0) * pxPerMm
      drawRoundedRectPath(ctx, x, y, bw, bh, r)
      if (w.bgcolor && w.bgcolor !== 'transparent') {
        ctx.fillStyle = w.bgcolor
        ctx.fill()
      }
      if (lineW > 0) {
        ctx.strokeStyle = w.borderColor || '#000000'
        ctx.lineWidth = Math.max(0.75, lineW)
        ctx.stroke()
      }
    } else if (w.type === 'label-border') {
      const rawW = String(w.borderWidth || '1px').trim().toLowerCase()
      const parsed = rawW === 'thin' ? 1 : rawW === 'medium' ? 2 : rawW === 'thick' ? 3 : parseFloat(rawW)
      const thick = Math.max(0.75, (Number.isFinite(parsed) && parsed > 0 ? parsed : 1) * 0.65)
      ctx.strokeStyle = w.borderColor || '#000000'
      ctx.lineWidth = thick
      ctx.beginPath()
      if (w.borderType === 'left') {
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + bh)
      } else {
        ctx.moveTo(x, y)
        ctx.lineTo(x + bw, y)
      }
      ctx.stroke()
    } else if (w.type === 'label-txt') {
      if (w.bgcolor && w.bgcolor !== 'transparent') {
        ctx.fillStyle = w.bgcolor
        ctx.fillRect(x, y, bw, bh)
      }
      if (w.border) {
        const lineW = Math.max(0.75, (Number(w.borderWidth) > 0 ? Number(w.borderWidth) : 0.25) * pxPerMm)
        ctx.strokeStyle = w.borderColor || '#000000'
        ctx.lineWidth = lineW
        ctx.strokeRect(x, y, bw, bh)
      }

      let txt = resolveWidgetDisplayValue(w, {}, false, {}, page?.defaultModel || '')
      const transform = w.textTransform || (w.uppercase ? 'uppercase' : 'none')
      if (transform === 'uppercase') txt = String(txt).toUpperCase()
      else if (transform === 'lowercase') txt = String(txt).toLowerCase()

      const fontSizePx = Math.max(4, (Number(w.fontSize) || 8) * (25.4 / 72) * pxPerMm)
      const fontStyle = w.italic ? 'italic' : 'normal'
      const fontWeight = w.fontWeight ? '700' : '400'
      const fontFamily = formatCssFontFamily(w.font)
      ctx.font = `${fontStyle} ${fontWeight} ${fontSizePx}px ${fontFamily}`
      ctx.fillStyle = w.color || '#000000'
      ctx.textBaseline = 'top'

      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, bw, bh)
      ctx.clip()

      const lines = wrapTextLines(ctx, txt, Math.max(4, bw - 2))
      const lineHeightPx = fontSizePx * (Number(w.lineHeight) || 1.15)
      const totalTextH = lines.length * lineHeightPx
      let startY = y
      if (!w.alignItems || w.alignItems === 'center') {
        startY = y + Math.max(0, (bh - totalTextH) / 2)
      } else if (w.alignItems === 'flex-end') {
        startY = y + Math.max(0, bh - totalTextH)
      }

      const align = w.textAlign || 'left'
      ctx.textAlign = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left'
      const textX =
        align === 'center' ? x + bw / 2 : align === 'right' ? x + bw - 1 : x + 1

      lines.forEach((line, idx) => {
        ctx.fillText(line, textX, startY + idx * lineHeightPx)
      })
      ctx.restore()
    } else if (w.type === 'label-qrcode') {
      const val = String(resolveWidgetDisplayValue(w, {}, false, {}, page?.defaultModel || '') || 'SAMPLE').trim() || 'SAMPLE'
      const qrCanvas = await renderQrToCanvas(w, val, Math.max(bw, bh))
      if (qrCanvas) {
        ctx.drawImage(qrCanvas, x, y, bw, bh)
      }
    } else if (w.type === 'label-barcode') {
      const val = String(resolveWidgetDisplayValue(w, {}, false, {}, page?.defaultModel || '') || 'SAMPLE').trim() || 'SAMPLE'
      const img = await renderBarcodeToImage(w, val)
      if (img) {
        ctx.drawImage(img, x, y, bw, bh)
      }
    } else if ((w.type === 'label-image' || w.type === 'label-pic') && w.src) {
      const img = await loadImageSafe(w.src)
      if (img) {
        try {
          ctx.drawImage(img, x, y, bw, bh)
        } catch {
          // Abaikan bila cross-origin image men-taint canvas
        }
      }
    }

    ctx.restore()
  }

  return canvas
}

/**
 * Render preview thumbnail ringan (<= 58 KB agar aman masuk kolom TEXT `label_templates.thumbnail`).
 */
export async function generateTemplateThumbnailDataUrl(page, widgets) {
  const attempts = [
    { dim: 300, mime: 'image/webp', quality: 0.8 },
    { dim: 260, mime: 'image/webp', quality: 0.65 },
    { dim: 220, mime: 'image/jpeg', quality: 0.72 },
    { dim: 180, mime: 'image/jpeg', quality: 0.55 },
  ]

  for (const cfg of attempts) {
    try {
      const canvas = await renderCanvasAtScale(page, widgets, cfg.dim)
      if (!canvas) return null
      const dataUrl = canvas.toDataURL(cfg.mime, cfg.quality)
      if (dataUrl && dataUrl.length <= MAX_THUMBNAIL_BYTES) {
        return dataUrl
      }
    } catch {
      // Abaikan error canvas (mis. tainted external image) agar proses simpan tetap sukses
      return null
    }
  }
  return null
}
