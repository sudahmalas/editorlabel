<script setup>
import { ref, watch, onMounted, computed, nextTick } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import { formatCssFontFamily, PX_PER_MM, resolveWidgetDisplayValue } from '@/constants/erpWidgets'

const props = defineProps({
  widget: { type: Object, required: true },
  zoom: { type: Number, default: 2 },
  dynamicSampleByModel: { type: Object, default: () => ({}) },
  defaultModel: { type: String, default: '' },
  previewWithSample: { type: Boolean, default: false },
})

const scale = computed(() => PX_PER_MM * props.zoom)
const barcodeSvgRef = ref(null)
const qrSvgMarkup = ref('')
const barcodeError = ref(false)

const displayValue = computed(() =>
  resolveWidgetDisplayValue(
    props.widget,
    {},
    props.previewWithSample,
    props.dynamicSampleByModel,
    props.defaultModel,
  )
)

const rotationDeg = computed(() => {
  const r = Number(props.widget.rotate || 0)
  return Number.isFinite(r) ? r : 0
})

const containerBoxStyle = computed(() => {
  const w = props.widget
  const s = scale.value
  return {
    left: `${(Number(w.leftMm) || 0) * s}px`,
    top: `${(Number(w.topMm) || 0) * s}px`,
    width: `${Math.max(1, Number(w.widthMm) || 1) * s}px`,
    height: `${Math.max(0.5, Number(w.heightMm) || 0.5) * s}px`,
    zIndex: Number(w.z) || 0,
    transform: rotationDeg.value ? `rotate(${rotationDeg.value}deg)` : 'none',
    transformOrigin: 'center center',
    display: w.visible === false ? 'none' : 'block',
  }
})

const textWidgetStyle = computed(() => {
  const w = props.widget
  const s = scale.value
  // 1 pt = 1/72 inch = 0.352778 mm; skalakan terhadap px/mm * zoom agar identik saat cetak
  const fontSizePx = (Number(w.fontSize) || 8) * (25.4 / 72) * s
  const decorations = []
  if (w.underline) decorations.push('underline')
  if (w.strikethrough) decorations.push('line-through')
  const effectiveTransform = w.textTransform || (w.uppercase ? 'uppercase' : 'none')
  return {
    width: '100%',
    height: '100%',
    fontFamily: formatCssFontFamily(w.font),
    fontSize: `${fontSizePx}px`,
    lineHeight: w.lineHeight ?? 1.15,
    letterSpacing: `${(Number(w.letterSpacing) || 0) * (25.4 / 72) * s}px`,
    fontWeight: w.fontWeight ? '700' : '400',
    fontStyle: w.italic ? 'italic' : 'normal',
    textDecoration: decorations.length ? decorations.join(' ') : 'none',
    textTransform: effectiveTransform,
    textShadow: w.shadow ? '0 1px 1px rgba(0, 0, 0, 0.35), 1px 0 1px rgba(255, 255, 255, 0.85)' : 'none',
    color: w.color || '#000000',
    backgroundColor: w.bgcolor && w.bgcolor !== 'transparent' ? w.bgcolor : 'transparent',
    display: 'flex',
    alignItems: w.alignItems || 'center',
    justifyContent:
      w.textAlign === 'center'
        ? 'center'
        : w.textAlign === 'right'
          ? 'flex-end'
          : 'flex-start',
    textAlign: w.textAlign || 'left',
    border: w.border
      ? `${Math.max(1, (Number(w.borderWidth) > 0 ? Number(w.borderWidth) : 0.25) * s)}px solid ${w.borderColor || '#000000'}`
      : 'none',
    overflow: 'hidden',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    boxSizing: 'border-box',
    padding: '0 1px',
  }
})

const borderWidgetStyle = computed(() => {
  const w = props.widget
  const rawW = String(w.borderWidth || '1px').trim().toLowerCase()
  const parsedPx =
    rawW === 'thin' ? 1 : rawW === 'medium' ? 2 : rawW === 'thick' ? 3 : parseFloat(rawW)
  const thicknessPx = Math.max(0.5, Number.isFinite(parsedPx) && parsedPx > 0 ? parsedPx : 1) * (props.zoom / 2)
  const borderCss = `${thicknessPx}px ${w.borderStyle || 'solid'} ${w.borderColor || '#000000'}`
  if (w.borderType === 'left') {
    return {
      width: '100%',
      height: '100%',
      borderLeft: borderCss,
    }
  }
  return {
    width: '100%',
    height: '100%',
    borderTop: borderCss,
  }
})

const containerWidgetStyle = computed(() => {
  const w = props.widget
  const s = scale.value
  return {
    width: '100%',
    height: '100%',
    backgroundColor: w.bgcolor || '#ffffff',
    borderStyle: 'solid',
    borderColor: w.borderColor || '#000000',
    borderWidth: `${Math.max(0, Number(w.borderWidth) || 0) * s}px`,
    borderRadius: `${Math.max(0, Number(w.radius) || 0) * s}px`,
    display: w.display || 'block',
    flexDirection: w.dir || 'row',
    justifyContent: w.justify || 'flex-start',
    alignItems: w.align || 'flex-start',
    boxSizing: 'border-box',
  }
})

const imageFilterStyle = computed(() => ({
  width: '100%',
  height: '100%',
  objectFit: props.widget.objectFit || 'contain',
  filter: props.widget.blackWhite ? 'grayscale(100%) contrast(250%)' : 'none',
}))

const renderBarcode = async () => {
  if (props.widget.type !== 'label-barcode') return
  await nextTick()
  const el = barcodeSvgRef.value
  if (!el) return
  const val = String(displayValue.value || 'SAMPLE').trim() || 'SAMPLE'
  try {
    barcodeError.value = false
    JsBarcode(el, val, {
      format: props.widget.barcodeFormat || 'CODE128',
      displayValue: props.widget.showText !== false,
      font: 'Neuzeit Book, monospace',
      fontSize: Math.max(8, (Number(props.widget.barcodeFontSize) || 8) * 1.4),
      margin: 0,
      width: 2,
      height: 48,
      background: 'transparent',
      lineColor: '#000000',
    })
    el.setAttribute('width', '100%')
    el.setAttribute('height', '100%')
    el.setAttribute('preserveAspectRatio', 'none')
  } catch {
    barcodeError.value = true
  }
}

const renderQr = async () => {
  if (props.widget.type !== 'label-qrcode') return
  const val = String(displayValue.value || 'SAMPLE').trim() || 'SAMPLE'
  try {
    const svg = await QRCode.toString(val, {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: props.widget.errorCorrectionLevel || 'M',
      color: {
        dark: '#000000',
        light: '#0000',
      },
    })
    qrSvgMarkup.value = svg.replace(
      '<svg ',
      '<svg style="width:100%;height:100%;display:block;" '
    )
  } catch {
    qrSvgMarkup.value = ''
  }
}

watch(
  () => [
    props.widget.type,
    displayValue.value,
    props.widget.barcodeFormat,
    props.widget.showText,
    props.widget.barcodeFontSize,
    props.widget.errorCorrectionLevel,
  ],
  () => {
    if (props.widget.type === 'label-barcode') renderBarcode()
    if (props.widget.type === 'label-qrcode') renderQr()
  },
  { immediate: true }
)

onMounted(() => {
  if (props.widget.type === 'label-barcode') renderBarcode()
  if (props.widget.type === 'label-qrcode') renderQr()
})
</script>

<template>
  <div class="absolute select-none" :style="containerBoxStyle">
    <!-- 1. Text -->
    <div v-if="widget.type === 'label-txt'" :style="textWidgetStyle">
      <span class="w-full">{{ displayValue }}</span>
    </div>

    <!-- 2. Barcode SVG -->
    <div
      v-else-if="widget.type === 'label-barcode'"
      class="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <svg v-if="!barcodeError" ref="barcodeSvgRef" class="block h-full w-full" />
      <div v-else class="text-[10px] text-rose-600">Barcode invalid</div>
    </div>

    <!-- 3. QR Code SVG -->
    <div
      v-else-if="widget.type === 'label-qrcode'"
      class="h-full w-full overflow-hidden"
      v-html="qrSvgMarkup"
    />

    <!-- 4. Border / Garis -->
    <div v-else-if="widget.type === 'label-border'" :style="borderWidgetStyle" />

    <!-- 5. Container / Box -->
    <div v-else-if="widget.type === 'label-container'" :style="containerWidgetStyle" />

    <!-- 6 & 7. Upload Image & Logo -->
    <div
      v-else-if="widget.type === 'label-image' || widget.type === 'label-pic'"
      class="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <img
        v-if="widget.src"
        :src="widget.src"
        :alt="widget.name"
        :style="imageFilterStyle"
        draggable="false"
      />
      <div
        v-else
        class="flex h-full w-full flex-col items-center justify-center border border-dashed border-slate-400 bg-slate-100/70 text-[9px] text-slate-500"
      >
        <span>{{ widget.type === 'label-pic' ? 'LOGO' : 'IMAGE' }}</span>
      </div>
    </div>
  </div>
</template>
