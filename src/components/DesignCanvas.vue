<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Braces, Eye, Grid3x3, Magnet, Maximize2, ZoomIn, ZoomOut } from 'lucide-vue-next'
import { formatCssFontFamily, PX_PER_MM } from '@/constants/erpWidgets'
import DomWidgetRenderer from './DomWidgetRenderer.vue'

const props = defineProps({
  page: { type: Object, required: true },
  widgets: { type: Array, required: true },
  selectedId: { type: String, default: null },
  selectedIds: { type: Array, default: () => [] },
  zoom: { type: Number, default: 2 },
  showGrid: { type: Boolean, default: true },
  snapToGrid: { type: Boolean, default: true },
  gridSizeMm: { type: Number, default: 1 },
  dynamicSampleByModel: { type: Object, default: () => ({}) },
  previewWithSample: { type: Boolean, default: false },
})

const emit = defineEmits([
  'select',
  'select-multiple',
  'select-all',
  'update-widget',
  'update-widgets-batch',
  'commit-history',
  'delete-selected',
  'duplicate-selected',
  'undo',
  'redo',
  'zoom-in',
  'zoom-out',
  'zoom-reset',
  'set-zoom',
  'toggle-grid',
  'toggle-snap',
  'toggle-preview',
])

const viewportRef = ref(null)
const paperRef = ref(null)
const marqueeBox = ref(null)
const isAutoFit = ref(true)

const selectedSet = computed(() => {
  const list = props.selectedIds?.length
    ? props.selectedIds
    : props.selectedId
      ? [props.selectedId]
      : []
  return new Set(list)
})

const isWidgetSelected = (id) => selectedSet.value.has(id)

const groupBoundingBox = computed(() => {
  if (selectedSet.value.size <= 1) return null
  const items = props.widgets.filter((w) => selectedSet.value.has(w.id) && w.visible !== false)
  if (items.length <= 1) return null
  const minL = Math.min(...items.map((w) => Number(w.leftMm) || 0))
  const minT = Math.min(...items.map((w) => Number(w.topMm) || 0))
  const maxR = Math.max(
    ...items.map((w) => (Number(w.leftMm) || 0) + Math.max(1, Number(w.widthMm) || 1)),
  )
  const maxB = Math.max(
    ...items.map((w) => (Number(w.topMm) || 0) + Math.max(0.5, Number(w.heightMm) || 0.5)),
  )
  return {
    leftMm: minL,
    topMm: minT,
    widthMm: Math.max(1, maxR - minL),
    heightMm: Math.max(0.5, maxB - minT),
  }
})

const fitToScreen = () => {
  const el = viewportRef.value
  if (!el) return
  const availW = Math.max(120, el.clientWidth - 110)
  const availH = Math.max(120, el.clientHeight - 165)
  const baseW = Math.max(5, Number(props.page.widthMm || 50)) * PX_PER_MM
  const baseH = Math.max(5, Number(props.page.heightMm || 30)) * PX_PER_MM
  const raw = Math.min(availW / baseW, availH / baseH)
  const stepped = Math.floor(raw * 20) / 20
  const nextZoom = Math.min(4.5, Math.max(0.25, Number(stepped.toFixed(2))))
  emit('set-zoom', nextZoom)
}

const activateFit = () => {
  isAutoFit.value = true
  fitToScreen()
}

const handleManualZoom = (eventName) => {
  isAutoFit.value = false
  emit(eventName)
}

watch(
  [() => props.page.widthMm, () => props.page.heightMm],
  async () => {
    if (!isAutoFit.value) return
    await nextTick()
    fitToScreen()
  },
)

const scale = computed(() => PX_PER_MM * props.zoom)
const canvasWidthPx = computed(() => Math.max(20, Number(props.page.widthMm || 50) * scale.value))
const canvasHeightPx = computed(() => Math.max(20, Number(props.page.heightMm || 30) * scale.value))

const gridStyle = computed(() => {
  if (!props.showGrid) return {}
  const stepPx = (props.gridSizeMm || 1) * scale.value
  const majorPx = stepPx * 5
  return {
    backgroundImage: `
      linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px),
      linear-gradient(to right, rgba(100,116,139,0.25) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(100,116,139,0.25) 1px, transparent 1px)
    `,
    backgroundSize: `${stepPx}px ${stepPx}px, ${stepPx}px ${stepPx}px, ${majorPx}px ${majorPx}px, ${majorPx}px ${majorPx}px`,
  }
})

const snapVal = (valMm) => {
  if (!props.snapToGrid) return Number(valMm.toFixed(2))
  const step = Math.max(0.25, Number(props.gridSizeMm) || 0.5)
  return Number((Math.round(valMm / step) * step).toFixed(2))
}

const interaction = ref(null)
const editingId = ref(null)
const editingText = ref('')
const inlineInputRef = ref(null)

const startInlineEdit = async (widget) => {
  if (widget.locked || widget.type !== 'label-txt' || widget.sources !== 'static') return
  editingId.value = widget.id
  editingText.value = widget.text || ''
  await nextTick()
  const el = Array.isArray(inlineInputRef.value) ? inlineInputRef.value[0] : inlineInputRef.value
  el?.focus?.()
  el?.select?.()
}

const finishInlineEdit = (widget, cancel = false) => {
  if (editingId.value !== widget.id) return
  if (!cancel && editingText.value !== (widget.text || '')) {
    emit('update-widget', widget.id, { text: editingText.value }, true)
  }
  editingId.value = null
}

const getPaperPointMm = (clientX, clientY) => {
  const el = paperRef.value
  if (!el) return { xMm: 0, yMm: 0 }
  const rect = el.getBoundingClientRect()
  const s = scale.value || 1
  return {
    xMm: (clientX - rect.left) / s,
    yMm: (clientY - rect.top) / s,
  }
}

const initMarqueeInteraction = (event, pendingClickId = null) => {
  const additive = event.shiftKey || event.ctrlKey || event.metaKey
  const baseIds = additive ? Array.from(selectedSet.value) : []
  const startPt = getPaperPointMm(event.clientX, event.clientY)
  interaction.value = {
    mode: pendingClickId ? 'locked-or-marquee' : 'marquee',
    pendingClickId,
    startX: event.clientX,
    startY: event.clientY,
    startXMm: startPt.xMm,
    startYMm: startPt.yMm,
    baseIds,
    additive,
    moved: false,
  }
  if (!pendingClickId) {
    marqueeBox.value = { leftMm: startPt.xMm, topMm: startPt.yMm, widthMm: 0, heightMm: 0 }
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

const startMarquee = (event) => {
  if (event.button !== 0) return
  if (editingId.value) return
  initMarqueeInteraction(event, null)
}

const startDrag = (event, widget) => {
  if (event.button !== 0) return
  if (editingId.value === widget.id) {
    event.stopPropagation()
    return
  }
  event.stopPropagation()

  if (event.altKey) {
    initMarqueeInteraction(event, null)
    return
  }

  const isAdditive = event.shiftKey || event.ctrlKey || event.metaKey
  if (isAdditive) {
    emit('select', widget.id, { toggle: true })
    return
  }

  const alreadyMultiSelected = isWidgetSelected(widget.id) && selectedSet.value.size > 1
  if (!alreadyMultiSelected) {
    emit('select', widget.id)
  }

  if (widget.locked) {
    if (!alreadyMultiSelected) {
      initMarqueeInteraction(event, widget.id)
    }
    return
  }

  const dragWidgets = alreadyMultiSelected
    ? props.widgets.filter((w) => selectedSet.value.has(w.id) && !w.locked)
    : [widget]

  if (dragWidgets.length === 0) return

  interaction.value = {
    mode: 'drag',
    primaryId: widget.id,
    primaryOrigLeft: Number(widget.leftMm) || 0,
    primaryOrigTop: Number(widget.topMm) || 0,
    items: dragWidgets.map((w) => ({
      id: w.id,
      origLeft: Number(w.leftMm) || 0,
      origTop: Number(w.topMm) || 0,
    })),
    pendingNarrowId: alreadyMultiSelected ? widget.id : null,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

const startResize = (event, widget, handle) => {
  if (event.button !== 0 || widget.locked) return
  event.stopPropagation()
  interaction.value = {
    mode: 'resize',
    handle,
    id: widget.id,
    startX: event.clientX,
    startY: event.clientY,
    origLeft: Number(widget.leftMm) || 0,
    origTop: Number(widget.topMm) || 0,
    origW: Number(widget.widthMm) || 5,
    origH: Number(widget.heightMm) || 5,
    moved: false,
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

const onPointerMove = (event) => {
  const st = interaction.value
  if (!st) return

  if (st.mode === 'locked-or-marquee') {
    const dist = Math.hypot(event.clientX - st.startX, event.clientY - st.startY)
    if (dist < 4) return
    st.mode = 'marquee'
    st.moved = true
  }

  if (st.mode === 'marquee') {
    const dist = Math.hypot(event.clientX - st.startX, event.clientY - st.startY)
    if (dist >= 3) st.moved = true
    const curPt = getPaperPointMm(event.clientX, event.clientY)
    const leftMm = Math.min(st.startXMm, curPt.xMm)
    const topMm = Math.min(st.startYMm, curPt.yMm)
    const widthMm = Math.abs(curPt.xMm - st.startXMm)
    const heightMm = Math.abs(curPt.yMm - st.startYMm)
    marqueeBox.value = { leftMm, topMm, widthMm, heightMm }

    if (st.moved) {
      const rightMm = leftMm + widthMm
      const bottomMm = topMm + heightMm
      const hitIds = props.widgets
        .filter((w) => {
          if (w.visible === false || w.locked) return false
          const wl = Number(w.leftMm) || 0
          const wt = Number(w.topMm) || 0
          const wr = wl + Math.max(1, Number(w.widthMm) || 1)
          const wb = wt + Math.max(0.5, Number(w.heightMm) || 0.5)
          return wl <= rightMm && wr >= leftMm && wt <= bottomMm && wb >= topMm
        })
        .map((w) => w.id)
      const nextIds = st.additive ? [...new Set([...st.baseIds, ...hitIds])] : hitIds
      emit('select-multiple', nextIds)
    }
    return
  }

  const dxMm = (event.clientX - st.startX) / scale.value
  const dyMm = (event.clientY - st.startY) / scale.value
  if (Math.abs(dxMm) > 0.05 || Math.abs(dyMm) > 0.05) {
    st.moved = true
  }

  if (st.mode === 'drag') {
    const targetPrimaryLeft = snapVal(st.primaryOrigLeft + dxMm)
    const targetPrimaryTop = snapVal(st.primaryOrigTop + dyMm)
    const appliedDx = targetPrimaryLeft - st.primaryOrigLeft
    const appliedDy = targetPrimaryTop - st.primaryOrigTop

    const updates = {}
    for (const item of st.items) {
      updates[item.id] = {
        leftMm: Number((item.origLeft + appliedDx).toFixed(2)),
        topMm: Number((item.origTop + appliedDy).toFixed(2)),
      }
    }
    emit('update-widgets-batch', updates, false)
    return
  }

  if (st.mode === 'resize') {
    let nextLeft = st.origLeft
    let nextTop = st.origTop
    let nextW = st.origW
    let nextH = st.origH

    if (st.handle.includes('e')) nextW = Math.max(1, st.origW + dxMm)
    if (st.handle.includes('s')) nextH = Math.max(0.5, st.origH + dyMm)
    if (st.handle.includes('w')) {
      const candidateW = Math.max(1, st.origW - dxMm)
      nextLeft = st.origLeft + (st.origW - candidateW)
      nextW = candidateW
    }
    if (st.handle.includes('n')) {
      const candidateH = Math.max(0.5, st.origH - dyMm)
      nextTop = st.origTop + (st.origH - candidateH)
      nextH = candidateH
    }

    emit('update-widget', st.id, {
      leftMm: snapVal(nextLeft),
      topMm: snapVal(nextTop),
      widthMm: snapVal(nextW),
      heightMm: snapVal(nextH),
    })
  }
}

const onPointerUp = () => {
  const st = interaction.value
  interaction.value = null
  marqueeBox.value = null
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)

  if (!st) return
  if (st.mode === 'locked-or-marquee') {
    if (st.pendingClickId) emit('select', st.pendingClickId)
    return
  }
  if (st.mode === 'marquee') {
    if (!st.moved && !st.additive) {
      emit('select', null)
    }
    return
  }
  if (st.mode === 'drag') {
    if (!st.moved && st.pendingNarrowId) {
      emit('select', st.pendingNarrowId)
      return
    }
    if (st.moved) {
      emit('commit-history')
    }
    return
  }
  if (st.moved) {
    emit('commit-history')
  }
}

const selectionBoxStyle = (widget) => {
  const s = scale.value
  const rot = Number(widget.rotate || 0)
  return {
    left: `${(Number(widget.leftMm) || 0) * s}px`,
    top: `${(Number(widget.topMm) || 0) * s}px`,
    width: `${Math.max(1, Number(widget.widthMm) || 1) * s}px`,
    height: `${Math.max(0.5, Number(widget.heightMm) || 0.5) * s}px`,
    zIndex: (Number(widget.z) || 0) + 1000,
    transform: rot ? `rotate(${rot}deg)` : 'none',
    transformOrigin: 'center center',
    display: widget.visible === false ? 'none' : 'block',
  }
}

const handleKeyDown = (event) => {
  const tag = (event.target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
    return
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    if (event.shiftKey) emit('redo')
    else emit('undo')
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    emit('redo')
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
    event.preventDefault()
    emit('duplicate-selected')
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
    event.preventDefault()
    emit('select-all')
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key === '0') {
    event.preventDefault()
    activateFit()
    return
  }
  if (event.key === 'Escape' && selectedSet.value.size > 0 && !editingId.value) {
    emit('select', null)
    return
  }

  if (selectedSet.value.size === 0) return

  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    emit('delete-selected')
    return
  }

  const movable = props.widgets.filter((w) => selectedSet.value.has(w.id) && !w.locked)
  if (movable.length === 0) return
  const step = event.shiftKey ? 1 : 0.5
  let dx = 0
  let dy = 0
  if (event.key === 'ArrowLeft') dx = -step
  else if (event.key === 'ArrowRight') dx = step
  else if (event.key === 'ArrowUp') dy = -step
  else if (event.key === 'ArrowDown') dy = step
  else return

  event.preventDefault()
  const updates = {}
  for (const w of movable) {
    updates[w.id] = {
      leftMm: Number(((Number(w.leftMm) || 0) + dx).toFixed(2)),
      topMm: Number(((Number(w.topMm) || 0) + dy).toFixed(2)),
    }
  }
  emit('update-widgets-batch', updates, true)
}

const rulerTicksX = computed(() => {
  const max = Math.ceil(Number(props.page.widthMm || 50))
  const list = []
  for (let mm = 0; mm <= max; mm += 5) {
    list.push({ mm, px: mm * scale.value })
  }
  return list
})

const rulerTicksY = computed(() => {
  const max = Math.ceil(Number(props.page.heightMm || 30))
  const list = []
  for (let mm = 0; mm <= max; mm += 5) {
    list.push({ mm, px: mm * scale.value })
  }
  return list
})

const handles = [
  { key: 'nw', cls: '-left-1 -top-1 cursor-nwse-resize' },
  { key: 'n', cls: 'left-1/2 -top-1 -translate-x-1/2 cursor-ns-resize' },
  { key: 'ne', cls: '-right-1 -top-1 cursor-nesw-resize' },
  { key: 'e', cls: '-right-1 top-1/2 -translate-y-1/2 cursor-ew-resize' },
  { key: 'se', cls: '-right-1 -bottom-1 cursor-nwse-resize' },
  { key: 's', cls: 'left-1/2 -bottom-1 -translate-x-1/2 cursor-ns-resize' },
  { key: 'sw', cls: '-left-1 -bottom-1 cursor-nesw-resize' },
  { key: 'w', cls: '-left-1 top-1/2 -translate-y-1/2 cursor-ew-resize' },
]

let resizeObserver = null

onMounted(async () => {
  window.addEventListener('keydown', handleKeyDown)
  await nextTick()
  if (isAutoFit.value) {
    fitToScreen()
  }
  if (typeof ResizeObserver !== 'undefined' && viewportRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (isAutoFit.value) fitToScreen()
    })
    resizeObserver.observe(viewportRef.value)
  }
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  resizeObserver?.disconnect()
})
</script>

<template>
  <div class="relative isolate z-0 flex min-h-0 flex-1 flex-col overflow-hidden">
    <div
      ref="viewportRef"
      class="checker-bg relative flex flex-1 overflow-auto p-10 pb-16 select-none"
      @pointerdown="startMarquee"
    >
    <div class="relative m-auto inline-block">
      <!-- Top Ruler (mm) -->
      <div
        class="pointer-events-none absolute -top-5 left-0 h-4 border-b border-slate-400 text-[9px] font-medium text-slate-600"
        :style="{ width: `${canvasWidthPx}px` }"
      >
        <div
          v-for="tick in rulerTicksX"
          :key="`rx-${tick.mm}`"
          class="absolute bottom-0 border-l border-slate-500 pl-0.5 leading-none"
          :style="{ left: `${tick.px}px` }"
        >
          {{ tick.mm }}
        </div>
      </div>

      <!-- Left Ruler (mm) -->
      <div
        class="pointer-events-none absolute -left-6 top-0 w-5 border-r border-slate-400 text-[9px] font-medium text-slate-600"
        :style="{ height: `${canvasHeightPx}px` }"
      >
        <div
          v-for="tick in rulerTicksY"
          :key="`ry-${tick.mm}`"
          class="absolute right-0.5 border-t border-slate-500 pr-0.5 leading-none"
          :style="{ top: `${tick.px}px` }"
        >
          {{ tick.mm }}
        </div>
      </div>

      <!-- Physical Label Surface (DOM/SVG) — tampilkan kelebihan elemen di luar batas kertas -->
      <div
        ref="paperRef"
        class="relative overflow-visible shadow-xl ring-1 ring-slate-400"
        :style="{
          width: `${canvasWidthPx}px`,
          height: `${canvasHeightPx}px`,
          backgroundColor: page.backgroundColor || '#ffffff',
        }"
      >
        <!-- Paper Boundary Guide (selalu terlihat di atas elemen yang melewati tepi) -->
        <div class="pointer-events-none absolute inset-0 z-[999] ring-1 ring-slate-500/60" />

        <!-- Grid Overlay -->
        <div
          v-if="showGrid"
          class="pointer-events-none absolute inset-0 z-0"
          :style="gridStyle"
        />

        <!-- Rendered DOM/SVG Widgets -->
        <DomWidgetRenderer
          v-for="w in widgets"
          :key="w.id"
          :widget="w"
          :zoom="zoom"
          :dynamic-sample-by-model="dynamicSampleByModel"
          :default-model="page.defaultModel || ''"
          :preview-with-sample="previewWithSample"
        />

        <!-- Interactive Hitboxes & Selection Handles -->
        <div
          v-for="w in widgets"
          :key="`hit-${w.id}`"
          class="absolute"
          :class="
            isWidgetSelected(w.id)
              ? selectedSet.size > 1
                ? 'outline-1 outline-sky-500 bg-sky-500/[0.04]'
                : 'outline-2 outline-sky-500'
              : 'hover:outline hover:outline-sky-300/80'
          "
          :style="selectionBoxStyle(w)"
          @pointerdown="(e) => startDrag(e, w)"
          @dblclick.stop="startInlineEdit(w)"
        >
          <textarea
            v-if="editingId === w.id"
            ref="inlineInputRef"
            v-model="editingText"
            class="h-full w-full resize-none border-none bg-white/95 p-0.5 text-slate-900 focus:outline-none"
            :style="{
              fontFamily: formatCssFontFamily(w.font),
              fontSize: `${(Number(w.fontSize) || 8) * (25.4 / 72) * scale}px`,
              lineHeight: w.lineHeight ?? 1.15,
              letterSpacing: `${(Number(w.letterSpacing) || 0) * (25.4 / 72) * scale}px`,
              fontWeight: w.fontWeight ? '700' : '400',
              fontStyle: w.italic ? 'italic' : 'normal',
              textDecoration: [w.underline ? 'underline' : '', w.strikethrough ? 'line-through' : ''].filter(Boolean).join(' ') || 'none',
              textTransform: w.textTransform || (w.uppercase ? 'uppercase' : 'none'),
              textAlign: w.textAlign || 'left',
            }"
            @pointerdown.stop
            @blur="finishInlineEdit(w, false)"
            @keydown.escape.prevent="finishInlineEdit(w, true)"
            @keydown.ctrl.enter.prevent="finishInlineEdit(w, false)"
          />
          <template v-else-if="selectedSet.size === 1 && isWidgetSelected(w.id) && !w.locked">
            <span
              v-for="h in handles"
              :key="h.key"
              class="absolute h-2 w-2 rounded-xs border border-sky-600 bg-white shadow-xs"
              :class="h.cls"
              @pointerdown="(e) => startResize(e, w, h.key)"
            />
          </template>
        </div>

        <!-- Group Bounding Box Frame (saat >= 2 elemen dipilih bersama) -->
        <div
          v-if="groupBoundingBox"
          class="pointer-events-none absolute z-[1050] border border-dashed border-sky-600/90"
          :style="{
            left: `${groupBoundingBox.leftMm * scale}px`,
            top: `${groupBoundingBox.topMm * scale}px`,
            width: `${groupBoundingBox.widthMm * scale}px`,
            height: `${groupBoundingBox.heightMm * scale}px`,
          }"
        >
          <span class="absolute -top-5 left-0 rounded bg-sky-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
            {{ selectedSet.size }} dipilih
          </span>
        </div>

        <!-- Marquee Drag Selection Overlay -->
        <div
          v-if="marqueeBox"
          class="pointer-events-none absolute z-[1060] border border-sky-500 bg-sky-500/15"
          :style="{
            left: `${marqueeBox.leftMm * scale}px`,
            top: `${marqueeBox.topMm * scale}px`,
            width: `${marqueeBox.widthMm * scale}px`,
            height: `${marqueeBox.heightMm * scale}px`,
          }"
        />
      </div>

      <!-- Dimension badge -->
      <div class="mt-2 flex items-center justify-between text-[11px] font-medium text-slate-600">
        <span>{{ page.widthMm }} × {{ page.heightMm }} mm ({{ page.printMode }})</span>
        <span class="text-slate-400">{{ Math.round(zoom * 100) }}%</span>
      </div>
    </div>
    </div>

    <!-- Floating Bottom Canvas HUD (Figma / Canva / Prima style) -->
    <div
      class="pointer-events-auto absolute bottom-3 left-1/2 z-[1100] flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 px-2 py-1 text-[11px] text-slate-700 shadow-lg backdrop-blur-sm select-none"
      @pointerdown.stop
    >
      <!-- Mode Variabel vs Mode Sampel Segmented Pill -->
      <div
        class="flex items-center rounded-lg bg-slate-100 p-0.5"
        title="Beralih antara tampilan Placeholder Variabel & Data Sampel"
      >
        <button
          type="button"
          class="flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold transition"
          :class="
            !previewWithSample
              ? 'bg-white text-sky-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          "
          @click="previewWithSample && emit('toggle-preview')"
        >
          <Braces class="h-3 w-3" />
          <span>Variabel</span>
        </button>
        <button
          type="button"
          class="flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold transition"
          :class="
            previewWithSample
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          "
          @click="!previewWithSample && emit('toggle-preview')"
        >
          <Eye class="h-3 w-3" />
          <span>Sampel</span>
        </button>
      </div>

      <div class="h-4 w-px bg-slate-200" />

      <!-- Grid & Snap -->
      <div class="flex items-center gap-0.5">
        <button
          type="button"
          class="flex h-6 items-center gap-1 rounded-md px-2 text-[10.5px] font-medium transition"
          :class="
            showGrid
              ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
              : 'text-slate-600 hover:bg-slate-100'
          "
          title="Tampilkan / Sembunyikan Grid 1mm"
          @click="emit('toggle-grid')"
        >
          <Grid3x3 class="h-3.5 w-3.5" />
          <span>Grid</span>
        </button>
        <button
          type="button"
          class="flex h-6 items-center gap-1 rounded-md px-2 text-[10.5px] font-medium transition"
          :class="
            snapToGrid
              ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
              : 'text-slate-600 hover:bg-slate-100'
          "
          title="Snap ke Grid saat geser/resize"
          @click="emit('toggle-snap')"
        >
          <Magnet class="h-3 w-3" />
          <span>Snap</span>
        </button>
      </div>

      <div class="h-4 w-px bg-slate-200" />

      <!-- Zoom & Fit Controls -->
      <div class="flex items-center gap-0.5">
        <button
          type="button"
          class="flex h-6 w-6 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="Perkecil Zoom"
          @click="handleManualZoom('zoom-out')"
        >
          <ZoomOut class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          class="h-6 min-w-11 rounded-md px-1 text-center font-mono text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
          title="Reset Zoom ke 200%"
          @click="handleManualZoom('zoom-reset')"
        >
          {{ Math.round(zoom * 100) }}%
        </button>
        <button
          type="button"
          class="flex h-6 w-6 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="Perbesar Zoom"
          @click="handleManualZoom('zoom-in')"
        >
          <ZoomIn class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          class="ml-0.5 flex h-6 items-center gap-1 rounded-md px-2 text-[10.5px] font-semibold transition"
          :class="
            isAutoFit
              ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          "
          title="Sesuaikan ukuran label ke layar otomatis (Ctrl+0)"
          @click="activateFit"
        >
          <Maximize2 class="h-3 w-3" />
          <span>Fit</span>
        </button>
      </div>
    </div>
  </div>
</template>
