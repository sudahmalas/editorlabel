import { evaluateLabelExpression } from '@/utils/expressionEvaluator'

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
]

export const SYSTEM_FALLBACK_FONTS = [
  { label: 'Arial', value: 'Arial' },
  { label: 'Calibri', value: 'Calibri' },
  { label: 'Cambria', value: 'Cambria' },
  { label: 'Consolas', value: 'Consolas' },
  { label: 'Courier New', value: 'Courier New' },
  { label: 'Georgia', value: 'Georgia' },
  { label: 'Impact', value: 'Impact' },
  { label: 'Segoe UI', value: 'Segoe UI' },
  { label: 'Tahoma', value: 'Tahoma' },
  { label: 'Times New Roman', value: 'Times New Roman' },
  { label: 'Trebuchet MS', value: 'Trebuchet MS' },
  { label: 'Verdana', value: 'Verdana' },
  { label: 'Arial / Sans-Serif', value: 'Arial, sans-serif' },
  { label: 'Monospace', value: 'monospace' },
  { label: 'Serif', value: 'serif' },
  { label: 'Sans-Serif', value: 'sans-serif' },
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
        variableSource: '',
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
        letterSpacing: 0,
        fontWeight: false,
        italic: false,
        underline: false,
        strikethrough: false,
        textTransform: 'none',
        uppercase: false,
        shadow: false,
        border: false,
        borderWidth: 0.25,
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
        variableSource: '',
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
        variableSource: '',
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
    jumlah: 1,
    defaultModel: '',
    isActive: true,
    ...overrides,
  }
}

export const DATE_FORMAT_PRESETS = [
  { value: 'dd/MM/yyyy', label: 'Tanggal/Bulan/Tahun (dd/MM/yyyy)' },
  { value: 'dd-MM-yyyy', label: 'Tanggal-Bulan-Tahun (dd-MM-yyyy)' },
  { value: 'yyyy-MM-dd', label: 'ISO (yyyy-MM-dd)' },
  { value: 'dd MMMM yyyy', label: 'Tanggal Lengkap (dd MMMM yyyy)' },
  { value: 'dd MMM yyyy', label: 'Bulan Singkat (dd MMM yyyy)' },
  { value: 'dddd, dd MMMM yyyy', label: 'Hari & Tanggal (dddd, dd MMMM yyyy)' },
  { value: 'dd/MM/yyyy HH:mm', label: 'Tanggal & Jam (dd/MM/yyyy HH:mm)' },
  { value: 'HH:mm:ss', label: 'Jam:Menit:Detik (HH:mm:ss)' },
]

export const DATE_FORMAT_TOKENS = [
  { token: 'dd', desc: 'Tanggal 2 digit (01–31)' },
  { token: 'MM', desc: 'Bulan angka (01–12)' },
  { token: 'MMM', desc: 'Bulan singkat (Jan–Des)' },
  { token: 'MMMM', desc: 'Nama bulan penuh (Januari–Desember)' },
  { token: 'yyyy', desc: 'Tahun 4 digit (2026)' },
  { token: 'yy', desc: 'Tahun 2 digit (26)' },
  { token: 'dddd', desc: 'Nama hari penuh (Senin–Minggu)' },
  { token: 'ddd', desc: 'Nama hari singkat (Sen–Min)' },
  { token: 'HH', desc: 'Jam 24-jam (00–23)' },
  { token: 'mm', desc: 'Menit (00–59)' },
  { token: 'ss', desc: 'Detik (00–59)' },
]

const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']
const HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function parseFlexibleDate(rawValue) {
  if (rawValue instanceof Date) {
    return Number.isNaN(rawValue.getTime()) ? null : rawValue
  }
  const raw = String(rawValue || '').trim()
  if (!raw) return null

  // Format dd/MM/yyyy atau dd-MM-yyyy (opsional HH:mm[:ss])
  const dmyMatch = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/)
  if (dmyMatch) {
    const [, dStr, mStr, yStr, hhStr = '0', mmStr = '0', ssStr = '0'] = dmyMatch
    const d = Number(dStr)
    const m = Number(mStr)
    const y = Number(yStr)
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const candidate = new Date(y, m - 1, d, Number(hhStr), Number(mmStr), Number(ssStr))
      if (!Number.isNaN(candidate.getTime())) return candidate
    }
  }

  // SQL/ISO 'YYYY-MM-DD HH:mm:ss' -> replace space with T so local parsing stays consistent
  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw) ? raw.replace(/\s+/, 'T') : raw
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * Format tanggal berdasarkan token Indonesia/ERP.
 */
export function formatDateValue(rawValue, fmt = 'dd/MM/yyyy') {
  if (!rawValue) return ''
  const date = parseFlexibleDate(rawValue)
  if (!date) return String(rawValue)

  const pad = (n) => String(n).padStart(2, '0')
  const monthIdx = date.getMonth()
  const dayIdx = date.getDay()
  const yearStr = String(date.getFullYear())
  const map = {
    yyyy: yearStr,
    YYYY: yearStr,
    yy: yearStr.slice(-2),
    YY: yearStr.slice(-2),
    MMMM: BULAN_PANJANG[monthIdx] || '',
    MMM: BULAN_PENDEK[monthIdx] || '',
    MM: pad(monthIdx + 1),
    dddd: HARI_PANJANG[dayIdx] || '',
    ddd: HARI_PENDEK[dayIdx] || '',
    dd: pad(date.getDate()),
    DD: pad(date.getDate()),
    HH: pad(date.getHours()),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds()),
  }

  return String(fmt || 'dd/MM/yyyy').replace(
    /yyyy|YYYY|yy|YY|MMMM|MMM|MM|dddd|ddd|dd|DD|HH|mm|ss/g,
    (t) => map[t] ?? t,
  )
}

/**
 * Resolve ekspresi variabel (ternary kondisional maupun fallback `a || b || "Teks"`)
 * dari map dinamis per model maupun sampleFlat bawaan.
 */
function lookupVariableExpression(expr, modelMap = {}, sampleFlat = {}) {
  const clean = String(expr || '').trim().replace(/^\{|\}$/g, '')
  if (!clean) return ''

  const resolveField = (field) => {
    const dynVal = modelMap?.[field]
    if (dynVal !== undefined && dynVal !== null && String(dynVal) !== '') {
      return String(dynVal)
    }
    const flatVal = sampleFlat?.[field]
    if (flatVal !== undefined && flatVal !== null && String(flatVal) !== '') {
      return String(flatVal)
    }
    return ''
  }

  return evaluateLabelExpression(clean, resolveField)
}

/**
 * Resolve nilai widget pada mode Design (`{variable}`) vs mode Preview (sample data).
 */
export function resolveWidgetDisplayValue(
  widget,
  sampleFlat = {},
  previewWithSample = false,
  dynamicSampleByModel = {},
  defaultModel = '',
) {
  if (!widget) return ''
  if (widget.sources === 'static') {
    const rawStatic = widget.text ?? ''
    if (widget.date && rawStatic) {
      return formatDateValue(rawStatic, widget.format)
    }
    return rawStatic
  }

  const varKey = String(widget.variable || '').trim().replace(/^\{|\}$/g, '')
  const effectiveModel = String(widget.variableSource || defaultModel || '').trim()
  const modelMap = effectiveModel && dynamicSampleByModel ? dynamicSampleByModel[effectiveModel] || {} : {}
  let rawVal = ''

  if (previewWithSample && varKey) {
    const resolved = lookupVariableExpression(varKey, modelMap, sampleFlat)
    rawVal = resolved !== '' ? resolved : `{${varKey}}`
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
