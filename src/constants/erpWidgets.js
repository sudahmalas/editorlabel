/**
 * Skema & definisi 7 elemen DOM/SVG mengikuti elemen id-grow-erp-main,
 * namun seluruh koordinat & dimensi dinormalisasi dalam satuan fisik milimeter (mm).
 */

export const SCHEMA_META = {
  engine: 'dom-v2',
  version: 1,
  unit: 'mm',
}

// 96 DPI standar CSS: 1 mm = 3.7795275591 px.
// Dipakai konsisten agar preview 100% proporsional terhadap ukuran fisik mm.
export const PX_PER_MM = 96 / 25.4

export const AVAILABLE_FONTS = [
  { label: 'Neuzeit Book (ERP Default)', value: 'Neuzeit Book' },
  { label: 'Neuzeit Bold', value: 'Neuzeit Bold' },
  { label: 'Neuzeit Heavy', value: 'Neuzeit Heavy' },
  { label: 'Montserrat Regular', value: 'Montserrat Regular' },
  { label: 'Montserrat Bold', value: 'Montserrat Bold' },
  { label: 'Bebas Neue', value: 'Bebas Neue' },
  { label: 'Nexa Book', value: 'Nexa Book' },
  { label: 'Nexa Black', value: 'Nexa Black' },
  { label: 'Arial / Sans-Serif', value: 'Arial, sans-serif' },
  { label: 'Monospace', value: 'monospace' },
]

export function formatCssFontFamily(fontName) {
  const raw = String(fontName || 'Neuzeit Book').trim()
  if (!raw) return "'Neuzeit Book', sans-serif"
  if (raw.includes(',') || ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui'].includes(raw.toLowerCase())) {
    return raw
  }
  return `"${raw}", sans-serif`
}

export const TEMPLATE_TYPES = [
  { label: 'Gelang / Pasien', value: 'pasien' },
  { label: 'Umum / Inventaris', value: 'umum' },
  { label: 'Farmasi', value: 'farmasi' },
  { label: 'Gizi', value: 'gizi' },
  { label: 'Lainnya', value: 'lainnya' },
]

export const WIDGET_CATALOG = [
  { type: 'label-txt', title: 'Text', description: 'Teks statis atau variabel dinamis' },
  { type: 'label-barcode', title: 'Barcode', description: 'Barcode Code-128 vektor SVG' },
  { type: 'label-qrcode', title: 'QR Code', description: 'QR Code vektor SVG' },
  { type: 'label-border', title: 'Border / Garis', description: 'Garis pemisah horizontal / vertikal' },
  { type: 'label-container', title: 'Container / Box', description: 'Kotak / pembungkus latar & border' },
  { type: 'label-image', title: 'Upload Image', description: 'Unggah gambar khusus pada label' },
  { type: 'label-pic', title: 'Logo', description: 'Logo instansi / rumah sakit' },
]

export function generateElementId() {
  return 'el_' + Math.random().toString(36).slice(2, 10)
}

export function createDefaultWidget(type, overrides = {}) {
  const base = {
    id: generateElementId(),
    type,
    leftMm: 2,
    topMm: 2,
    z: 1,
    rotate: '0',
    visible: true,
    locked: false,
  }

  switch (type) {
    case 'label-txt':
      return {
        ...base,
        name: 'Text',
        widthMm: 26,
        heightMm: 5,
        sources: 'static',
        variable: '',
        text: 'Teks Label',
        prefix: '',
        suffix: '',
        separator: ' ',
        date: false,
        format: 'dd/MM/yyyy',
        font: 'Neuzeit Book',
        fontSize: 8,
        lineHeight: 1.15,
        fontWeight: false,
        uppercase: false,
        border: false,
        borderColor: '#000000',
        color: '#000000',
        bgcolor: 'transparent',
        alignItems: 'center',
        textAlign: 'left',
        ...overrides,
      }

    case 'label-barcode':
      return {
        ...base,
        name: 'Barcode',
        widthMm: 30,
        heightMm: 10,
        sources: 'custom',
        variable: 'serial_number',
        text: 'SN-2026-0001',
        barcodeFormat: 'CODE128',
        showText: true,
        barcodeFontSize: 8,
        ...overrides,
      }

    case 'label-qrcode':
      return {
        ...base,
        name: 'QR Code',
        widthMm: 14,
        heightMm: 14,
        sources: 'custom',
        variable: 'serial_number',
        text: 'SN-2026-0001',
        errorCorrectionLevel: 'M',
        ...overrides,
      }

    case 'label-border':
      return {
        ...base,
        name: 'Garis',
        widthMm: 30,
        heightMm: 1,
        borderType: 'bottom', // bottom = horizontal, left = vertical
        borderStyle: 'solid', // solid | dotted | dashed
        borderWidth: '1px',   // 1px | 2px | 3px
        borderColor: '#000000',
        ...overrides,
      }

    case 'label-container':
      return {
        ...base,
        name: 'Container',
        widthMm: 32,
        heightMm: 14,
        z: 0,
        bgcolor: '#ffffff',
        borderColor: '#000000',
        borderWidth: 0.3, // mm
        radius: 1,        // mm
        display: 'block',
        dir: 'row',
        justify: 'flex-start',
        align: 'flex-start',
        ...overrides,
      }

    case 'label-image':
      return {
        ...base,
        name: 'Upload Image',
        widthMm: 12,
        heightMm: 12,
        src: '',
        blackWhite: false,
        objectFit: 'contain',
        ...overrides,
      }

    case 'label-pic':
      return {
        ...base,
        name: 'Logo',
        widthMm: 12,
        heightMm: 12,
        src: '',
        variable: 'logo',
        blackWhite: false,
        objectFit: 'contain',
        ...overrides,
      }

    default:
      throw new Error(`Tipe widget tidak dikenal: ${type}`)
  }
}

export function createDefaultPage(overrides = {}) {
  return {
    title: 'Template Label Baru',
    deskripsi: '',
    tipe: 'umum',
    kategori: 'inventaris_sn',
    widthMm: 50,
    heightMm: 30,
    backgroundColor: '#ffffff',
    printMode: 'landscape',
    isActive: true,
    ...overrides,
  }
}

/**
 * Format tanggal sederhana berdasarkan token umum Indonesia/ERP.
 */
export function formatDateValue(rawValue, fmt = 'dd/MM/yyyy') {
  if (!rawValue) return ''
  const date = new Date(rawValue)
  if (Number.isNaN(date.getTime())) return String(rawValue)

  const pad = (n) => String(n).padStart(2, '0')
  const map = {
    yyyy: String(date.getFullYear()),
    YYYY: String(date.getFullYear()),
    YY: String(date.getFullYear()).slice(-2),
    MM: pad(date.getMonth() + 1),
    dd: pad(date.getDate()),
    DD: pad(date.getDate()),
    HH: pad(date.getHours()),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds()),
  }

  return String(fmt || 'dd/MM/yyyy').replace(/yyyy|YYYY|YY|MM|dd|DD|HH|mm|ss/g, (t) => map[t] ?? t)
}

/**
 * Resolve nilai widget pada mode Design (`{variable}`) vs mode Preview (sample data).
 */
export function resolveWidgetDisplayValue(widget, sampleFlat = {}, previewWithSample = false) {
  if (!widget) return ''
  if (widget.sources === 'static') {
    return widget.text ?? ''
  }

  const varKey = String(widget.variable || '').trim().replace(/^\{|\}$/g, '')
  let rawVal = ''

  if (previewWithSample && varKey) {
    rawVal = sampleFlat[varKey] ?? `{${varKey}}`
  } else if (varKey) {
    rawVal = `{${varKey}}`
  } else {
    rawVal = widget.text ?? ''
  }

  if (previewWithSample && widget.date && rawVal && !String(rawVal).startsWith('{')) {
    rawVal = formatDateValue(rawVal, widget.format)
  }

  if (widget.type === 'label-txt') {
    const parts = [widget.prefix, rawVal, widget.suffix].filter((p) => p !== undefined && p !== null && String(p) !== '')
    const sep = widget.separator !== undefined && widget.separator !== null ? String(widget.separator) : ' '
    return parts.join(sep)
  }

  return String(rawVal || widget.text || '')
}
